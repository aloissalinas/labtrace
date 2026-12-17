import { useCallback, useEffect, useState } from "react";
import { supabaseConfigured } from "./supabaseClient";
import * as api from "./lib/api";
import { clearUserData } from "./lib/offline";
import useLabData from "./lib/useLabData";
import { BottomNav, Toast } from "./components/ui";
import Logo from "./components/Logo";
import AuthScreen, { SetupScreen } from "./screens/AuthScreen";
import HomeScreen from "./screens/HomeScreen";
import ItemDetailsScreen from "./screens/ItemDetailsScreen";
import BorrowFormScreen from "./screens/BorrowFormScreen";
import ProfileScreen from "./screens/ProfileScreen";
import ItemFormScreen from "./screens/ItemFormScreen";

const SETTINGS_KEY = "labtrace.settings";
const ME_KEY = "labtrace.me";

function loadSettings() {
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  try {
    return { theme: prefersDark ? "dark" : "light", textSize: "normal", loanDays: 3, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
  } catch {
    return { theme: "light", textSize: "normal", loanDays: 3 };
  }
}

export default function App() {
  const [settings, setSettingsState] = useState(loadSettings);
  const setSettings = (patch) => setSettingsState((s) => { const n = { ...s, ...patch }; localStorage.setItem(SETTINGS_KEY, JSON.stringify(n)); return n; });

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.text = settings.textSize;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", settings.theme === "dark" ? "#2A0B12" : "#A3162F");
  }, [settings.theme, settings.textSize]);

  if (!supabaseConfigured) return <Shell><SetupScreen /></Shell>;
  return <Shell><Authed settings={settings} setSettings={setSettings} /></Shell>;
}

function Shell({ children }) {
  return <div className="app-shell">{children}</div>;
}

function Authed({ settings, setSettings }) {
  const [session, setSession] = useState(undefined);
  const [me, setMe] = useState(() => { try { return JSON.parse(localStorage.getItem(ME_KEY)); } catch { return null; } });
  const [meState, setMeState] = useState("loading");

  useEffect(() => {
    api.getSession().then(setSession).catch(() => setSession(null));
    const sub = api.onAuthChange(setSession);
    return () => sub.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    let alive = true;
    api.fetchMe(session.user.id)
      .then((row) => {
        if (!alive) return;
        setMe(row);
        setMeState(row ? "ok" : "missing");
        if (row) localStorage.setItem(ME_KEY, JSON.stringify(row));
      })
      .catch(() => alive && setMeState(me ? "ok" : "missing")); // offline: keep the saved copy
    return () => { alive = false; };
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSignOut() {
    await api.signOut().catch(() => {});
    clearUserData();
    localStorage.removeItem(ME_KEY);
    setMe(null);
    setSession(null);
  }

  if (session === undefined || (session && meState === "loading" && !me)) {
    return <div className="screen splash"><Logo height={34} /></div>;
  }
  if (!session) return <AuthScreen />;
  if (!me) {
    return (
      <div className="screen auth">
        <div className="content">
          <div className="auth-brand"><Logo height={34} /></div>
          <p>Your account is not linked to a borrower record yet. Ask the lab custodian to check your student number, then sign in again.</p>
          <button className="btn btn-secondary btn-block" onClick={handleSignOut}>Sign out</button>
        </div>
      </div>
    );
  }
  return <Main me={me} settings={settings} setSettings={setSettings} onSignOut={handleSignOut} />;
}

function Main({ me, settings, setSettings, onSignOut }) {
  const isCustodian = me.role === "CUSTODIAN";
  const data = useLabData(me);
  const [stack, setStack] = useState([{ name: "home" }]);
  const [toast, setToast] = useState("");
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const top = stack[stack.length - 1];

  // Android back button / browser back closes the current screen instead of leaving the app
  useEffect(() => {
    const onPop = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const push = (screen) => { window.history.pushState({ labtrace: true }, ""); setStack((s) => [...s, screen]); window.scrollTo(0, 0); };
  const back = () => window.history.back();
  const goTab = (tab) => {
    if (tab === "borrow") { setStack([{ name: "home" }]); push({ name: "form", mode: "borrow" }); return; }
    setStack([{ name: tab }]);
    window.scrollTo(0, 0);
  };
  const doneToHome = (msg) => {
    setToast(msg);
    if (stack.length > 1) window.history.go(-(stack.length - 1)); // drop the screens we pushed; go(0) would reload the page
    setStack([{ name: "home" }]);
  };

  const handleRecord = async (type, payload) => {
    const result = await data.record(type, payload);
    const word = type === "borrow" ? "Borrow" : "Return";
    doneToHome(result === "queued" ? "Saved offline, will sync" : `${word} recorded`);
  };

  const handleSync = useCallback(() => data.flush(), [data]);

  const item = top.itemId ? data.items.find((i) => i.item_id === top.itemId) : null;
  let screen;
  switch (top.name) {
    case "details":
      screen = (
        <ItemDetailsScreen item={item} loan={item ? data.loans[item.item_id] : null} isCustodian={isCustodian} online={data.online}
          onBack={back}
          onEdit={() => push({ name: "itemForm", itemId: top.itemId })}
          onBorrow={() => push({ name: "form", mode: "borrow", itemId: top.itemId })}
          onReturn={(p) => handleRecord("return", p)} />
      );
      break;
    case "form":
      screen = (
        <BorrowFormScreen items={data.items} loans={data.loans} initialMode={top.mode} initialItemId={top.itemId} loanDays={settings.loanDays}
          online={data.online} onCancel={back} onSubmit={handleRecord} />
      );
      break;
    case "itemForm":
      screen = (
        <ItemFormScreen item={item} online={data.online} onCancel={back}
          onSaved={async (msg) => { await data.reload(); doneToHome(msg); }} />
      );
      break;
    case "profile":
      screen = <ProfileScreen me={me} data={data} settings={settings} setSettings={setSettings} onSignOut={onSignOut}
        onAddItem={() => push({ name: "itemForm" })} onSync={handleSync} />;
      break;
    default:
      screen = (
        <HomeScreen data={data} isCustodian={isCustodian} filter={filter} setFilter={setFilter} query={query} setQuery={setQuery}
          onOpenItem={(id) => push({ name: "details", itemId: id })}
          onBorrow={() => push({ name: "form", mode: "borrow" })}
          onReturn={(p) => handleRecord("return", p)}
          onSync={handleSync} />
      );
  }

  const showNav = top.name === "home" || top.name === "profile";
  return (
    <>
      <main className={showNav ? "with-nav" : ""}>{screen}</main>
      {showNav && <BottomNav active={top.name} onNavigate={goTab} isCustodian={isCustodian} />}
      <Toast message={toast} onDone={() => setToast("")} />
    </>
  );
}
