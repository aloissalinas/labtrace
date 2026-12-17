-- Sample data for demos. Run after schema.sql.
insert into public.items (item_code, name, category, location) values
  ('EL-014', 'Arduino Uno R3',          'Electronics', 'Cabinet A, Shelf 2'),
  ('EL-021', 'Digital Multimeter',      'Electronics', 'Cabinet B'),
  ('EL-030', 'Breadboard 830-point',    'Electronics', 'Cabinet B'),
  ('EL-032', 'Logic Probe',             'Electronics', 'Cabinet A, Shelf 1'),
  ('EL-040', 'Jumper Wire Kit',         'Electronics', 'Cabinet B'),
  ('CA-003', 'Casio fx-991ES Plus',     'Calculators', 'Drawer 1'),
  ('CA-004', 'Casio fx-991ES Plus',     'Calculators', 'Drawer 1'),
  ('BK-112', 'Data Structures, 3rd ed.', 'Books',      'Shelf C'),
  ('TL-007', 'Soldering Iron 60W',      'Tools',       'Tool rack');

insert into public.borrowers (student_no, full_name, program) values
  ('230123', 'Juan Dela Cruz', 'BSCpE 3'),
  ('224410', 'Maria Santos',   'BSCpE 4'),
  ('230145', 'Alois Salinas',  'BSCpE 3');

-- Dates are relative to today so the overdue example always stays overdue
with b as (select borrower_id, student_no from public.borrowers),
     i as (select item_id, item_code from public.items)
insert into public.transactions (client_id, item_id, borrower_id, borrow_date, due_date, return_date, condition_notes)
select gen_random_uuid(), i.item_id, b.borrower_id, v.bd, v.dd, v.rd, v.notes
from (values
  ('EL-014', '230123', current_date - 6,  current_date - 3, null::date,           'Includes USB cable'),
  ('EL-032', '224410', current_date - 4,  current_date - 1, null::date,           null),
  ('CA-003', '230145', current_date - 1,  current_date + 2, null::date,           null),
  ('BK-112', '224410', current_date - 2,  current_date + 5, null::date,           null),
  ('EL-014', '224410', current_date - 21, current_date - 18, current_date - 18,   null)
) as v(code, sno, bd, dd, rd, notes)
join i on i.item_code = v.code
join b on b.student_no = v.sno;

update public.items it set status = 'BORROWED', current_due_date = t.due_date
from public.transactions t where t.item_id = it.item_id and t.return_date is null;
