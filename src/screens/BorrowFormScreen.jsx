import { useEffect, useMemo, useState } from "react";
import { AppBar, Notice, Segmented, SelectInput, TextInput } from "../components/ui";
import { displayStatus } from "../lib/status";
import { addDays, formatShort, todayISO } from "../lib/dates";
import { validateBorrow, validateReturn, STUDENT_NO } from "../lib/validation";
import { findBorrower, friendlyError } from "../lib/api";

export default function BorrowFormScreen({ items, loans, initialMode = "borrow", initialItemId, loanDays, online, onCancel, onSubmit }) {
  const today = todayISO();
  const [mode, setMode] = useState(initialMode);
  const available = useMemo(() => items.filter((i) => i.status === "AVAILABLE").sort((a, b) => a.name.localeCompare(b.name)), [items]);
  const borrowed = useMemo(() => items.filter((i) => i.status === "BORROWED").sort((a, b) => a.name.localeCompare(b.name)), [items]);

  const [b, setB] = useState({
    item_id: initialMode === "borrow" && initialItemId ? String(initialItemId) : "",
    student_no: "", full_name: "", program: "", borrow_date: today, due_date: addDays(today, loanDays), notes: "",
  });
  const [r, setR] = useState({ item_id: initialMode === "return" && initialItemId ? String(initialItemId) : "", return_date: today, notes: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [autoFilled, setAutoFilled] = useState(false);

  const setBF = (k) => (v) => { setB((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const setRF = (k) => (v) => { setR((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  useEffect(() => {
    const no = b.student_no.trim();
    if (!online || !STUDENT_NO.test(no)) return;
    let alive = true;
    findBorrower(no)
      .then((found) => {
        if (alive && found) {
          setB((s) => ({ ...s, full_name: s.full_name || found.full_name, program: s.program || found.program || "" }));
          setAutoFilled(true);
        }
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [b.student_no, online]);

  async function submit(e) {
    e.preventDefault();
    setFormError("");
    const isBorrow = mode === "borrow";
    const loan = !isBorrow && r.item_id ? loans[Number(r.item_id)] : null;
    const errs = isBorrow ? validateBorrow(b) : validateReturn(r, loan?.borrow_date);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (isBorrow) {
        await onSubmit("borrow", { ...b, item_id: Number(b.item_id), student_no: b.student_no.trim(), full_name: b.full_name.trim() });
      } else {
        await onSubmit("return", { ...r, item_id: Number(r.item_id) });
      }
    } catch (err) {
      setFormError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  const selectedReturn = r.item_id ? items.find((i) => i.item_id === Number(r.item_id)) : null;
  const returnLoan = selectedReturn ? loans[selectedReturn.item_id] : null;

  return (
    <div className="screen">
      <AppBar title={mode === "borrow" ? "Borrow item" : "Return item"} onBack={onCancel} />
      <form className="content form" onSubmit={submit} noValidate>
        <Segmented label="Record type" value={mode} onChange={(m) => { setMode(m); setErrors({}); setFormError(""); }}
          options={[{ value: "borrow", label: "Borrow" }, { value: "return", label: "Return" }]} />

        {formError && <Notice tone="error">{formError}</Notice>}

        {mode === "borrow" ? (
          <>
            <SelectInput label="Item" required value={b.item_id} onChange={setBF("item_id")} error={errors.item_id}>
              <option value="">Choose an available item</option>
              {available.map((i) => <option key={i.item_id} value={i.item_id}>{i.name} ({i.item_code})</option>)}
            </SelectInput>
            <TextInput label="Student number" required value={b.student_no} onChange={(v) => { setAutoFilled(false); setBF("student_no")(v.replace(/\D/g, "")); }}
              error={errors.student_no} hint="Name fills in automatically" inputMode="numeric" placeholder="e.g. 230123" autoComplete="off" maxLength={6} />
            <TextInput label="Borrower name" required value={b.full_name} onChange={setBF("full_name")} error={errors.full_name}
              hint={autoFilled ? "Filled in from student records" : ""} placeholder="e.g. Juan Dela Cruz" autoComplete="off" />
            <div className="row-2">
              <TextInput label="Borrow date" required type="date" value={b.borrow_date} onChange={setBF("borrow_date")} error={errors.borrow_date} />
              <TextInput label="Due date" required type="date" value={b.due_date} min={b.borrow_date ? addDays(b.borrow_date, 1) : undefined} onChange={setBF("due_date")} error={errors.due_date} />
            </div>
            <Field2 label="Notes (optional)">
              {(id) => <textarea id={id} className="input textarea" placeholder="e.g. includes probes and case" value={b.notes} onChange={(e) => setBF("notes")(e.target.value)} maxLength={300} />}
            </Field2>
          </>
        ) : (
          <>
            <SelectInput label="Item" required value={r.item_id} onChange={setRF("item_id")} error={errors.item_id}>
              <option value="">Choose a borrowed item</option>
              {borrowed.map((i) => (
                <option key={i.item_id} value={i.item_id}>
                  {i.name} ({i.item_code}){loans[i.item_id]?.borrowers ? ` – ${loans[i.item_id].borrowers.full_name}` : ""}{displayStatus(i) === "Overdue" ? " · overdue" : ""}
                </option>
              ))}
            </SelectInput>
            {returnLoan && (
              <p className="muted small">Borrowed {formatShort(returnLoan.borrow_date)} · due {formatShort(returnLoan.due_date)}</p>
            )}
            <TextInput label="Return date" required type="date" value={r.return_date} onChange={setRF("return_date")} error={errors.return_date} />
            <Field2 label="Condition notes (optional)">
              {(id) => <textarea id={id} className="input textarea" placeholder="e.g. returned complete, no damage" value={r.notes} onChange={(e) => setRF("notes")(e.target.value)} maxLength={300} />}
            </Field2>
          </>
        )}

        {!online && <Notice>Offline: saved on this phone, syncs later.</Notice>}

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary grow" disabled={busy}>
            {busy ? "Saving…" : mode === "borrow" ? "Confirm borrow" : "Confirm return"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field2({ label, children }) {
  const id = `f-${label.replace(/\W/g, "")}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
}
