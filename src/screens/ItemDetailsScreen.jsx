import { useEffect, useState } from "react";
import { AppBar, ConfirmDialog, StatusBadge } from "../components/ui";
import { CategoryIcon } from "../components/Icons";
import { displayStatus, daysOverdue } from "../lib/status";
import { formatDate, formatShort, todayISO } from "../lib/dates";
import { fetchHistory, friendlyError } from "../lib/api";

export default function ItemDetailsScreen({ item, loan, isCustodian, online, onBack, onEdit, onBorrow, onReturn }) {
  const [history, setHistory] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const itemId = item?.item_id;
  const itemStatus = item?.status;
  useEffect(() => {
    if (!itemId || !online) return;
    fetchHistory(itemId).then(setHistory).catch(() => setHistory(null));
  }, [itemId, itemStatus, online]);

  if (!item) return <div className="screen"><AppBar title="Item details" onBack={onBack} /><p className="empty">This item is no longer available.</p></div>;

  const st = displayStatus(item);
  const out = st !== "Available";
  const late = daysOverdue(item);

  const rows = [
    ["Item code", item.item_code],
    ["Category", item.category],
    ["Location", item.location || "—"],
  ];
  if (out && isCustodian && loan) {
    rows.push(["Borrowed by", loan.borrowers?.full_name || "—"], ["Student number", loan.borrowers?.student_no || "—"], ["Borrowed on", formatDate(loan.borrow_date)]);
  }
  if (out) rows.push(["Due back", st === "Overdue" ? `${formatShort(item.current_due_date)} · ${late} day${late === 1 ? "" : "s"} overdue` : formatDate(item.current_due_date)]);

  async function confirmReturn() {
    setBusy(true);
    setError("");
    try {
      await onReturn({ item_id: item.item_id, return_date: todayISO(), notes: "" });
      setConfirming(false);
    } catch (err) {
      setError(friendlyError(err));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <AppBar title="Item details" onBack={onBack} right={isCustodian && <button className="link-btn" onClick={onEdit}>Edit</button>} />
      <div className="content">
        <div className="photo"><CategoryIcon category={item.category} width={64} height={64} strokeWidth={1.6} /></div>
        <h2 className="detail-title">{item.name}</h2>
        <StatusBadge status={st} />
        {item.pending && <p className="muted small">Saved on this phone – waiting to sync.</p>}

        <dl className="info-panel">
          {rows.map(([k, v]) => (
            <div key={k} className="info-row">
              <dt>{k}</dt>
              <dd className={k === "Due back" && st === "Overdue" ? "danger" : ""}>{v}</dd>
            </div>
          ))}
        </dl>

        {error && <p className="form-error" role="alert">{error}</p>}

        {isCustodian && (
          <div className="stack">
            {out && <button className="btn btn-primary btn-block" onClick={() => setConfirming(true)}>Mark as returned</button>}
            <button className={`btn btn-block ${out ? "btn-disabled" : "btn-primary"}`} disabled={out} onClick={onBorrow}>
              {out ? "Borrow item (unavailable)" : "Borrow item"}
            </button>
            {out && <p className="muted small center">Item is currently borrowed.</p>}
          </div>
        )}

        <section className="history">
          <div className="list-head"><h2>Borrowing history</h2></div>
          {!online ? (
            <p className="muted small">History is shown when you are online.</p>
          ) : !history ? (
            <p className="muted small">Loading…</p>
          ) : history.length === 0 ? (
            <p className="muted small">No borrowing records yet.</p>
          ) : (
            <ul className="history-list">
              {history.map((h) => (
                <li key={h.transaction_id} className="history-row">
                  <span className="h-name">{h.borrowers?.full_name || "You"}</span>
                  <span className="muted small">{formatShort(h.borrow_date)} – {h.return_date ? formatShort(h.return_date) : "now"}</span>
                  <StatusBadge status={h.return_date ? "Returned" : h.due_date < todayISO() ? "Overdue" : "Borrowed"} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {confirming && (
        <ConfirmDialog
          title="Mark as returned?"
          message={`${item.name} (${item.item_code}) will be marked as returned today and become available.`}
          confirmLabel="Confirm"
          busy={busy}
          onCancel={() => setConfirming(false)}
          onConfirm={confirmReturn}
        />
      )}
    </div>
  );
}
