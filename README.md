# LabTrace

A lab and item borrow-and-return tracker. Log who borrowed shared items such as components, calculators or books, and when they're due back.

Created by **Alois Salinas** – BS Computer Engineering, Cebu Technological University

- **Built with:** React 18 + Vite (mobile web app that installs on a phone like an app), Supabase (database + sign-in)
- **Roles:** *Lab custodian* records borrows and returns; *students* see item status and their own borrowed items
- **Works offline:** borrows and returns made without internet are saved on the phone and uploaded automatically later
- **Themes:** crimson light mode and deep-red dark mode
- **Accessibility:** Normal / Large text size

## How to run

1. Install [Node.js 18+](https://nodejs.org), then in the project folder run:
   ```bash
   npm install
   ```
2. Create a free [Supabase](https://supabase.com) project. In **SQL Editor**, run `supabase/schema.sql`, then `supabase/seed.sql` for sample data.
3. Copy `.env.example` to `.env` and paste your **Project URL** and **anon public** key (Supabase → Project Settings → API).
4. Start the app and open http://localhost:5173:
   ```bash
   npm run dev
   ```
5. **Make a custodian account:** sign up in the app, then run this in the SQL Editor (use that account's email) and sign in again:
   ```sql
   update public.borrowers set role = 'CUSTODIAN'
   where user_id = (select id from auth.users where email = 'your-email@example.com');
   ```

**Install on a phone:** run `npm run build`, host the `dist/` folder on any HTTPS host (e.g. Netlify), open it on the phone and choose **Add to Home Screen**.

---

## How the app works

### Screens
| Screen | What it does |
|---|---|
| Sign in / Create account | Email sign-in through Supabase |
| Home | Item list with status (Available, Borrowed, Overdue), search, summary cards, filters, sync status |
| Item Details | Item information, current borrower (custodian only), Mark as returned, borrowing history |
| Borrow / Return Form | Records a borrow or a return, with validation |
| Profile & Settings | My borrowed items, light/dark mode, text size, sync status, loan period and Manage items (custodian) |
| Add / Edit item | Custodian adds, edits or archives inventory items |

### Rules the app checks (on the phone **and** in the database)
- Required fields can't be empty; a student number is exactly 6 digits (e.g. `230123`); an employee ID uses letters, numbers or dashes (e.g. `EMP-0042`).
- The due date must be after the borrow date.
- An item that is out can't be borrowed again. The database allows only one open loan per item.
- Only the custodian can record borrows and returns, or add and edit items.
- Students can see only their own loans; only the custodian sees who borrowed each item.

### Offline
- The last downloaded item list is kept on the phone, so the app opens without signal.
- A borrow or return made offline is queued on the phone, shown as **Pending sync**, and uploaded in order when the connection returns. Each record has its own ID, so it is never saved twice.
- If an offline record can't be saved (for example, someone lent the same item from another phone), it appears under **Profile → Needs review** for the custodian.

### Project structure
```
labtrace/
├─ index.html                 App page
├─ public/                    App icons, manifest (install on phone), sw.js (offline app shell)
├─ supabase/
│  ├─ schema.sql              Tables, rules (RLS) and borrow/return functions
│  └─ seed.sql                Sample (mock) data
└─ src/
   ├─ main.jsx                Starts the app
   ├─ App.jsx                 Sign-in state, screen navigation, settings
   ├─ styles.css              Crimson light/dark theme
   ├─ supabaseClient.js       Connects to Supabase using .env
   ├─ components/             Logo, icons, badges, buttons, fields, dialogs
   ├─ screens/                One file per screen
   └─ lib/
      ├─ api.js               Every Supabase call
      ├─ useLabData.js        Loads data, offline copy, sync
      ├─ offline.js           Offline storage and queue
      ├─ validation.js        Form rules
      ├─ status.js            Available / Borrowed / Overdue logic
      └─ dates.js             Date helpers
```

### Database (matches the ERD)
- **items** – item_id (PK), item_code, name, category, location, status, photo_path, current_due_date
- **borrowers** – borrower_id (PK), student_no, full_name, program, role, user_id (links to the sign-in account)
- **transactions** – transaction_id (PK), item_id (FK), borrower_id (FK), borrow_date, due_date, return_date, condition_notes, client_id (for offline sync)
