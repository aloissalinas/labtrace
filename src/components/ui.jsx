import { useEffect, useId, useRef } from "react";
import { BackIcon, CheckIcon, ClockIcon, WarnIcon, HomeIcon, PlusSquareIcon, UserIcon, ChevronDown, InfoIcon } from "./Icons";

// Status uses icon + word + colour so it never relies on colour alone
export function StatusBadge({ status }) {
  const Icon = { Available: CheckIcon, Returned: CheckIcon, Borrowed: ClockIcon, Overdue: WarnIcon }[status];
  return (
    <span className={`badge badge-${status.toLowerCase()}`}>
      <Icon width={14} height={14} strokeWidth={2.4} />
      {status}
    </span>
  );
}

export function AppBar({ title, onBack, right, large }) {
  return (
    <header className="appbar">
      {onBack && (
        <button className="icon-btn" onClick={onBack} aria-label="Back">
          <BackIcon />
        </button>
      )}
      <h1 className={large ? "appbar-title large" : "appbar-title"}>{title}</h1>
      {right && <div className="appbar-right">{right}</div>}
    </header>
  );
}

export function BottomNav({ active, onNavigate, isCustodian }) {
  const tabs = [
    { key: "home", label: "Home", Icon: HomeIcon },
    ...(isCustodian ? [{ key: "borrow", label: "Borrow", Icon: PlusSquareIcon }] : []),
    { key: "profile", label: "Profile", Icon: UserIcon },
  ];
  return (
    <nav className="bottom-nav" aria-label="Main">
      {tabs.map(({ key, label, Icon }) => (
        <button key={key} className={`tab ${active === key ? "active" : ""}`} onClick={() => onNavigate(key)} aria-current={active === key ? "page" : undefined}>
          <span className="tab-icon"><Icon /></span>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function Field({ label, required, error, hint, children }) {
  const id = useId();
  return (
    <div className={`field ${error ? "has-error" : ""}`}>
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children(id)}
      {error ? (
        <p className="field-error" role="alert">
          <WarnIcon width={14} height={14} /> {error}
        </p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput({ label, required, error, hint, value, onChange, ...rest }) {
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      {(id) => <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...rest} />}
    </Field>
  );
}

export function SelectInput({ label, required, error, hint, value, onChange, children, ...rest }) {
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      {(id) => (
        <div className="select-wrap">
          <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...rest}>
            {children}
          </select>
          <ChevronDown className="select-chev" />
        </div>
      )}
    </Field>
  );
}

export function Segmented({ options, value, onChange, label, small }) {
  return (
    <div className={`segmented ${small ? "small" : ""}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} role="radio" aria-checked={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)} type="button">
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ children, tone = "info" }) {
  return (
    <div className={`notice notice-${tone}`} role="status">
      {tone === "error" ? <WarnIcon /> : <InfoIcon />}
      <span>{children}</span>
    </div>
  );
}

export function Toast({ message, onDone }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => done.current(), 2600);
    return () => clearTimeout(t);
  }, [message]);
  if (!message) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <CheckIcon width={18} height={18} /> {message}
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel, busy }) {
  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="dlg-title">{title}</h2>
        <p>{message}</p>
        <div className="dialog-actions">
          <button className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="btn btn-primary" onClick={onConfirm} disabled={busy}>{busy ? "Saving…" : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function SyncPill({ online, pending, syncing, onClick }) {
  const label = syncing ? "Syncing…" : !online ? (pending ? `Offline · ${pending}` : "Offline") : pending ? `${pending} pending` : "Synced";
  const tone = !online ? "off" : pending || syncing ? "pending" : "ok";
  return (
    <button className={`sync-pill sync-${tone}`} onClick={onClick} aria-label={`Sync status: ${label}. Tap to sync now.`}>
      <span className="dot" aria-hidden="true" />
      {label}
    </button>
  );
}
