import { useState } from "react";
import { AppBar, Segmented, StatusBadge } from "../components/ui";
import { ChevronRight, LogoutIcon } from "../components/Icons";
import { formatDate, todayISO } from "../lib/dates";

export default function ProfileScreen({ me, data, settings, setSettings, onSignOut, onAddItem, onSync }) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const isCustodian = me.role === "CUSTODIAN";
  const initials = me.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  const today = todayISO();
  const syncLabel = data.syncing ? "Syncing…" : !data.online ? "Offline" : data.pending ? `${data.pending} pending · Sync now` : "Up to date";

  return (
    <div className="screen">
      <AppBar title="Profile & settings" large />
      <div className="content">
        <section className="card user-card">
          <span className="avatar" aria-hidden="true">{initials}</span>
          <div>
            <p className="user-name">{me.full_name}</p>
            <p className="muted small">{isCustodian ? "Lab custodian" : "Student"} · {me.student_no}{me.program ? ` · ${me.program}` : ""}</p>
          </div>
        </section>

        <h2 className="section-title">My borrowed items</h2>
        {data.myLoans.length === 0 ? (
          <p className="card muted small pad">You have no borrowed items.</p>
        ) : (
          <ul className="card list-card">
            {data.myLoans.map((l) => (
              <li key={l.transaction_id} className="setting-row">
                <span>
                  <span className="row-title">{l.items?.name}</span>
                  <span className="muted small block">Due {formatDate(l.due_date)}</span>
                </span>
                <StatusBadge status={l.due_date < today ? "Overdue" : "Borrowed"} />
              </li>
            ))}
          </ul>
        )}

        <h2 className="section-title">Settings</h2>
        <div className="card list-card">
          <div className="setting-row">
            <span className="row-title">Appearance</span>
            <Segmented small label="Appearance" value={settings.theme} onChange={(theme) => setSettings({ theme })}
              options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
          </div>
          <div className="setting-row">
            <span className="row-title">Text size</span>
            <Segmented small label="Text size" value={settings.textSize} onChange={(textSize) => setSettings({ textSize })}
              options={[{ value: "normal", label: "Normal" }, { value: "large", label: "Large" }]} />
          </div>
          <button className="setting-row as-button" onClick={onSync}>
            <span className="row-title">Sync status</span>
            <span className="row-value">{syncLabel} <ChevronRight width={16} height={16} /></span>
          </button>
          {isCustodian && (
            <>
              <div className="setting-row">
                <label className="row-title" htmlFor="loan-days">Default loan period</label>
                <select id="loan-days" className="mini-select" value={settings.loanDays} onChange={(e) => setSettings({ loanDays: Number(e.target.value) })}>
                  {[1, 2, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>)}
                </select>
              </div>
              <button className="setting-row as-button" onClick={onAddItem}>
                <span className="row-title">Manage items</span>
                <span className="row-value">Add item <ChevronRight width={16} height={16} /></span>
              </button>
            </>
          )}
          <button className="setting-row as-button" onClick={() => setPrivacyOpen((o) => !o)} aria-expanded={privacyOpen}>
            <span className="row-title">Data & privacy</span>
            <ChevronRight width={16} height={16} className={privacyOpen ? "rot" : ""} />
          </button>
          {privacyOpen && (
            <p className="muted small pad">
              LabTrace stores only your name, student number and program, plus the items you borrow and their dates. No address, phone number or photo is collected. Students can see only their own records; only the lab custodian can see who borrowed each item.
            </p>
          )}
        </div>

        {data.conflicts.length > 0 && (
          <>
            <h2 className="section-title danger">Needs review ({data.conflicts.length})</h2>
            <ul className="card list-card">
              {data.conflicts.map((c) => (
                <li key={c.id} className="setting-row">
                  <span>
                    <span className="row-title">{c.type === "borrow" ? `Borrow by ${c.payload.full_name}` : "Return"} · item #{c.payload.item_id}</span>
                    <span className="muted small block">{c.error}</span>
                  </span>
                  <button className="link-btn" onClick={() => data.dismissConflict(c.id)}>Dismiss</button>
                </li>
              ))}
            </ul>
          </>
        )}

        <button className="btn btn-secondary btn-block signout" onClick={onSignOut}>
          <LogoutIcon width={18} height={18} /> Sign out
        </button>
        <p className="muted small center credit">LabTrace v1.0 · Created by Alois Salinas</p>
      </div>
    </div>
  );
}
