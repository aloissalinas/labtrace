import { useMemo, useState } from "react";
import Logo from "../components/Logo";
import { CategoryIcon, CheckIcon, ChevronRight, PlusIcon, SearchIcon } from "../components/Icons";
import { ConfirmDialog, StatusBadge, SyncPill } from "../components/ui";
import { displayStatus, sortByStatus } from "../lib/status";
import { formatShort, todayISO } from "../lib/dates";
import { friendlyError } from "../lib/api";

const FILTERS = ["All", "Available", "Borrowed", "Overdue"];

export default function HomeScreen({ data, isCustodian, filter, setFilter, query, setQuery, onOpenItem, onBorrow, onReturn, onSync }) {
  const today = todayISO();
  const [returning, setReturning] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirmReturn() {
    setBusy(true);
    setError("");
    try {
      await onReturn({ item_id: returning.item_id, return_date: today, notes: "" });
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
      setReturning(null);
    }
  }
  const counts = useMemo(() => {
    const c = { Available: 0, Borrowed: 0, Overdue: 0 };
    data.items.forEach((i) => c[displayStatus(i, today)]++);
    return c;
  }, [data.items, today]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortByStatus(data.items, today).filter((i) => {
      if (filter !== "All" && displayStatus(i, today) !== filter) return false;
      if (!q) return true;
      return i.name.toLowerCase().includes(q) || i.item_code.toLowerCase().includes(q) || i.category.toLowerCase().includes(q);
    });
  }, [data.items, filter, query, today]);

  return (
    <div className={`screen ${isCustodian ? "has-fab" : ""}`}>
      <header className="appbar home-bar">
        <Logo height={20} />
        <SyncPill online={data.online} pending={data.pending} syncing={data.syncing} onClick={onSync} />
      </header>

      <div className="content">
        <label className="search">
          <SearchIcon />
          <input type="search" placeholder="Search items or item codes" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search items" />
        </label>

        <div className="summary">
          {["Available", "Borrowed", "Overdue"].map((s) => (
            <button key={s} className={`summary-card ${s === "Overdue" ? "overdue" : ""} ${filter === s ? "selected" : ""}`} onClick={() => setFilter(filter === s ? "All" : s)} aria-pressed={filter === s}>
              <strong>{counts[s]}</strong>
              <span>{s === "Overdue" ? "Overdue · View" : s}</span>
              {s === "Overdue" && <ChevronRight className="summary-chev" width={18} height={18} />}
            </button>
          ))}
        </div>

        <div className="chips" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button key={f} role="tab" aria-selected={filter === f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>

        <div className="list-head">
          <h2>{filter === "All" ? "All items" : `${filter} items`} <span className="muted">{shown.length}</span></h2>
          <span className="muted small">Sorted by status</span>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        {data.loading ? (
          <p className="empty">Loading items…</p>
        ) : shown.length === 0 ? (
          <p className="empty">{filter === "Overdue" && !query ? "All items are on time." : "No items match your search."}</p>
        ) : (
          <ul className="item-list">
            {shown.map((it) => {
              const st = displayStatus(it, today);
              const loan = data.loans[it.item_id];
              return (
                <li key={it.item_id} className="item-box">
                  <button className="item-card" onClick={() => onOpenItem(it.item_id)}>
                    <span className="thumb"><CategoryIcon category={it.category} width={26} height={26} /></span>
                    <span className="item-main">
                      <span className="item-name">{it.name}</span>
                      <span className="item-sub">{it.item_code} · {isCustodian && loan ? loan.borrowers?.full_name : it.category}</span>
                    </span>
                    <span className="item-side">
                      <StatusBadge status={st} />
                      <span className={`item-meta ${st === "Overdue" ? "danger" : ""}`}>
                        {it.pending ? "Pending sync" : st === "Available" ? it.location || "" : `Due ${formatShort(it.current_due_date)}`}
                      </span>
                    </span>
                  </button>
                  {isCustodian && st !== "Available" && !it.pending && (
                    <div className="card-actions">
                      <button className="return-btn" onClick={() => setReturning(it)}>
                        <CheckIcon width={16} height={16} strokeWidth={2.4} /> Return
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {returning && (
        <ConfirmDialog
          title="Mark as returned?"
          message={`${returning.name} (${returning.item_code}) will be marked as returned today and become available.`}
          confirmLabel="Confirm"
          busy={busy}
          onCancel={() => setReturning(null)}
          onConfirm={confirmReturn}
        />
      )}

      {isCustodian && (
        <button className="fab" onClick={onBorrow}>
          <PlusIcon width={22} height={22} strokeWidth={2.6} /> Borrow
        </button>
      )}
    </div>
  );
}
