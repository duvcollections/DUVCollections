"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const field =
  "w-full rounded-[18px] border-0 bg-mist px-4 py-3.5 text-[15px] text-ink ring-1 ring-ink/8 focus:bg-white focus:ring-2 focus:ring-iris focus:outline-none";

export function SignIn() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function call(url: string, body: unknown) {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Something went wrong.");
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-[28px] bg-white p-7 ring-1 ring-ink/8">
      {step === "email" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("/api/account/code", { email })) setStep("code");
          }}
        >
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em]">Sign in</h2>
          <p className="mt-1 text-[14px] text-duv-muted">No password. We&rsquo;ll email you a 6-digit code.</p>
          <label className="mt-5 block">
            <span className="text-[13px] font-bold text-duv-muted">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${field} mt-1`} />
          </label>
          <p className="mt-2 text-[12px] text-duv-faint-ink">Use the email you order with to see your past orders.</p>
          {err && <p role="alert" className="mt-3 text-[13.5px] font-semibold text-flame-ink">{err}</p>}
          <button type="submit" disabled={busy} className="btn btn-ink mt-5 w-full justify-center disabled:opacity-50">
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await call("/api/account/verify", { email, code })) router.refresh();
          }}
        >
          <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em]">Check your email</h2>
          <p className="mt-1 text-[14px] text-duv-muted">We sent a code to <strong className="text-ink">{email}</strong>. It expires in 10 minutes.</p>
          <label className="mt-5 block">
            <span className="text-[13px] font-bold text-duv-muted">6-digit code</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className={`${field} mt-1 text-center font-mono text-2xl tracking-[0.4em]`}
            />
          </label>
          {err && <p role="alert" className="mt-3 text-[13.5px] font-semibold text-flame-ink">{err}</p>}
          <button type="submit" disabled={busy || code.length !== 6} className="btn btn-ink mt-5 w-full justify-center disabled:opacity-50">
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button type="button" onClick={() => { setStep("email"); setCode(""); setErr(null); }} className="mt-3 w-full text-center text-[13px] font-bold text-duv-muted underline underline-offset-4">
            Use a different email
          </button>
        </form>
      )}
    </div>
  );
}
