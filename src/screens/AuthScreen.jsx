import { useState } from "react";
import Logo from "../components/Logo";
import { Notice, Segmented, TextInput } from "../components/ui";
import { validateSignIn, validateSignUp } from "../lib/validation";
import { friendlyError, signIn, signUp } from "../lib/api";

export default function AuthScreen() {
  const [mode, setMode] = useState("signin");
  const [f, setF] = useState({ email: "", password: "", full_name: "", student_no: "", program: "", account_type: "student" });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState({ tone: "", text: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    setMsg({ tone: "", text: "" });
    const errs = mode === "signin" ? validateSignIn(f) : validateSignUp(f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (mode === "signin") await signIn(f);
      else {
        const res = await signUp(f);
        if (!res.session) {
          setMsg({ tone: "info", text: "Account created. Check your email to confirm it, then sign in." });
          setMode("signin");
        }
      }
    } catch (err) {
      setMsg({ tone: "error", text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen auth">
      <div className="content">
        <div className="auth-brand">
          <Logo height={34} />
          <p className="muted">Lab and item borrow-and-return tracker</p>
        </div>
        <Segmented label="Sign in or create account" value={mode} onChange={(m) => { setMode(m); setErrors({}); setMsg({ tone: "", text: "" }); }}
          options={[{ value: "signin", label: "Sign in" }, { value: "signup", label: "Create account" }]} />
        <form className="form" onSubmit={submit} noValidate>
          {msg.text && <Notice tone={msg.tone}>{msg.text}</Notice>}
          {mode === "signup" && (
            <>
              <TextInput label="Full name" required value={f.full_name} onChange={set("full_name")} error={errors.full_name} autoComplete="name" />
              <Segmented small label="Account type" value={f.account_type}
                onChange={(t) => { setF((s) => ({ ...s, account_type: t, student_no: "", program: t === "staff" ? "" : s.program })); setErrors((e) => ({ ...e, student_no: undefined })); }}
                options={[{ value: "student", label: "I'm a student" }, { value: "staff", label: "I'm lab staff" }]} />
              {f.account_type === "student" ? (
                <>
                  <TextInput label="Student number" required value={f.student_no} onChange={(v) => set("student_no")(v.replace(/\D/g, ""))} error={errors.student_no}
                    placeholder="e.g. 230123" inputMode="numeric" maxLength={6} hint="6 digits" />
                  <TextInput label="Program and year (optional)" value={f.program} onChange={set("program")} placeholder="e.g. BSCpE 3" maxLength={20} />
                </>
              ) : (
                <TextInput label="Employee ID" required value={f.student_no} onChange={(v) => set("student_no")(v.toUpperCase())} error={errors.student_no}
                  placeholder="e.g. EMP-0042" maxLength={15} autoCapitalize="characters" hint="Lab custodian access is given by the system admin after you sign up." />
              )}
            </>
          )}
          <TextInput label="Email" required type="email" value={f.email} onChange={set("email")} error={errors.email} autoComplete="email" />
          <TextInput label="Password" required type="password" value={f.password} onChange={set("password")} error={errors.password}
            autoComplete={mode === "signin" ? "current-password" : "new-password"} hint={mode === "signup" ? "At least 6 characters" : ""} />
          <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SetupScreen() {
  return (
    <div className="screen auth">
      <div className="content">
        <div className="auth-brand"><Logo height={34} /></div>
        <Notice tone="error">Supabase is not connected yet.</Notice>
        <ol className="setup-steps">
          <li>Copy <code>.env.example</code> to a new file named <code>.env</code>.</li>
          <li>Paste your Supabase Project URL and anon key into it (Supabase → Project Settings → API).</li>
          <li>Stop the app (Ctrl + C) and run <code>npm run dev</code> again.</li>
        </ol>
      </div>
    </div>
  );
}
