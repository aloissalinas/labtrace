-- LabTrace schema. Run once in Supabase → SQL Editor. Safe to re-run (drops and recreates everything).

drop trigger  if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.borrow_item(uuid, bigint, text, text, text, date, date, text) cascade;
drop function if exists public.return_item(uuid, bigint, date, text) cascade;
drop function if exists public.is_custodian() cascade;
drop function if exists public.my_borrower_id() cascade;
drop table if exists public.transactions cascade;
drop table if exists public.items cascade;
drop table if exists public.borrowers cascade;

create table public.items (
  item_id          bigint generated always as identity primary key,
  item_code        varchar(20)  not null unique,
  name             varchar(100) not null,
  category         varchar(40)  not null,
  location         varchar(60),
  status           text not null default 'AVAILABLE' check (status in ('AVAILABLE', 'BORROWED', 'ARCHIVED')),
  photo_path       varchar(255),
  current_due_date date,                      -- lets students see Overdue without seeing the borrower
  created_at       timestamptz not null default now()
);

create table public.borrowers (
  borrower_id bigint generated always as identity primary key,
  student_no  varchar(15)  not null unique check (student_no ~ '^[A-Za-z0-9-]{3,15}$'),  -- students: 6 digits (checked in app); staff: e.g. EMP-0042
  full_name   varchar(100) not null,
  program     varchar(20),
  role        text not null default 'STUDENT' check (role in ('STUDENT', 'CUSTODIAN')),
  user_id     uuid unique references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.transactions (
  transaction_id  bigint generated always as identity primary key,
  client_id       uuid not null unique,         -- generated on the phone so an offline record is saved only once
  item_id         bigint not null references public.items (item_id),
  borrower_id     bigint not null references public.borrowers (borrower_id),
  borrow_date     date not null,
  due_date        date not null,
  return_date     date,
  condition_notes text,
  recorded_by     uuid references auth.users (id) default auth.uid(),
  created_at      timestamptz not null default now(),
  constraint due_after_borrow   check (due_date > borrow_date),
  constraint return_after_borrow check (return_date is null or return_date >= borrow_date)
);

-- Only one open loan per item: blocks double-lending
create unique index one_open_loan_per_item on public.transactions (item_id) where return_date is null;
create index transactions_borrower_idx on public.transactions (borrower_id);

create function public.is_custodian() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.borrowers where user_id = auth.uid() and role = 'CUSTODIAN');
$$;

create function public.my_borrower_id() returns bigint
language sql stable security definer set search_path = public as $$
  select borrower_id from public.borrowers where user_id = auth.uid();
$$;

-- Custodian only
create function public.borrow_item(
  p_client_id uuid, p_item_id bigint, p_student_no text, p_full_name text, p_program text,
  p_borrow_date date, p_due_date date, p_notes text
) returns public.transactions
language plpgsql security definer set search_path = public as $$
declare
  v_borrower bigint;
  v_tx public.transactions;
begin
  if not public.is_custodian() then raise exception 'NOT_ALLOWED: only the lab custodian can record borrows'; end if;

  -- same client_id already saved (offline record re-sent): return it unchanged
  select * into v_tx from public.transactions where client_id = p_client_id;
  if found then return v_tx; end if;

  if coalesce(trim(p_student_no), '') = '' or coalesce(trim(p_full_name), '') = '' then
    raise exception 'MISSING_FIELD: student number and name are required';
  end if;
  if p_due_date <= p_borrow_date then raise exception 'INVALID_DATE: due date must be after the borrow date'; end if;

  perform 1 from public.items where item_id = p_item_id and status = 'AVAILABLE' for update;
  if not found then raise exception 'ITEM_UNAVAILABLE: item is currently borrowed'; end if;

  insert into public.borrowers (student_no, full_name, program)
  values (trim(p_student_no), trim(p_full_name), nullif(trim(coalesce(p_program, '')), ''))
  on conflict (student_no) do update set full_name = excluded.full_name
  returning borrower_id into v_borrower;

  insert into public.transactions (client_id, item_id, borrower_id, borrow_date, due_date, condition_notes)
  values (p_client_id, p_item_id, v_borrower, p_borrow_date, p_due_date, nullif(trim(coalesce(p_notes, '')), ''))
  returning * into v_tx;

  update public.items set status = 'BORROWED', current_due_date = p_due_date where item_id = p_item_id;
  return v_tx;
end $$;

-- Custodian only
create function public.return_item(p_client_id uuid, p_item_id bigint, p_return_date date, p_notes text)
returns public.transactions
language plpgsql security definer set search_path = public as $$
declare v_tx public.transactions;
begin
  if not public.is_custodian() then raise exception 'NOT_ALLOWED: only the lab custodian can record returns'; end if;

  select * into v_tx from public.transactions where item_id = p_item_id and return_date is null for update;
  if not found then
    -- already returned (offline record re-sent): treat as done
    select * into v_tx from public.transactions where item_id = p_item_id order by return_date desc nulls last limit 1;
    if found then return v_tx; end if;
    raise exception 'NOT_BORROWED: this item has no open loan';
  end if;
  if p_return_date < v_tx.borrow_date then raise exception 'INVALID_DATE: return date is before the borrow date'; end if;

  update public.transactions
     set return_date = p_return_date,
         condition_notes = coalesce(nullif(trim(coalesce(p_notes, '')), ''), condition_notes)
   where transaction_id = v_tx.transaction_id
  returning * into v_tx;

  update public.items set status = 'AVAILABLE', current_due_date = null where item_id = p_item_id;
  return v_tx;
end $$;

-- On sign-up, link the account to an existing borrower with the same student number and name
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_no   text := trim(coalesce(new.raw_user_meta_data ->> 'student_no', ''));
  v_name text := trim(coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  v_prog text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'program', '')), '');
begin
  if v_no = '' or v_name = '' then return new; end if;
  update public.borrowers set user_id = new.id, program = coalesce(program, v_prog)
   where student_no = v_no and user_id is null and lower(full_name) = lower(v_name);
  if not found then
    insert into public.borrowers (student_no, full_name, program, user_id)
    values (v_no, v_name, v_prog, new.id)
    on conflict (student_no) do nothing;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Row Level Security
alter table public.items        enable row level security;
alter table public.borrowers    enable row level security;
alter table public.transactions enable row level security;

-- Items: everyone signed in can read; only the custodian can write
create policy items_read  on public.items for select to authenticated using (true);
create policy items_write on public.items for insert to authenticated with check (public.is_custodian());
create policy items_edit  on public.items for update to authenticated using (public.is_custodian()) with check (public.is_custodian());

-- Borrowers: custodian sees all; students see only themselves
create policy borrowers_read on public.borrowers for select to authenticated
  using (public.is_custodian() or user_id = auth.uid());

-- Transactions: custodian sees all; students see their own. Writes only via borrow_item / return_item
create policy tx_read on public.transactions for select to authenticated
  using (public.is_custodian() or borrower_id = public.my_borrower_id());

grant execute on function public.borrow_item(uuid, bigint, text, text, text, date, date, text) to authenticated;
grant execute on function public.return_item(uuid, bigint, date, text) to authenticated;
grant execute on function public.is_custodian() to authenticated;
revoke execute on function public.borrow_item(uuid, bigint, text, text, text, date, date, text) from anon, public;
revoke execute on function public.return_item(uuid, bigint, date, text) from anon, public;
