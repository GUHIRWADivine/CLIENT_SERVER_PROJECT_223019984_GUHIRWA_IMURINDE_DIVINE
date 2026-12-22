"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CircleUserRound,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sprout,
  Tractor,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";

type AccountPath = "renter" | "owner";

export default function Login() {
  const [accountPath, setAccountPath] = useState<AccountPath | null>(null);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (window.sessionStorage.getItem("farmrent-owner-application-pending") === "true") {
      setAccountPath("owner");
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      const session = result.data.session;
      if (!session) {
        if (mode === "signup" && accountPath === "owner") {
          window.sessionStorage.setItem("farmrent-owner-application-pending", "true");
          setMessage(
            "Check your email to confirm your account. Then sign in as an owner to submit your application for review.",
          );
        } else {
          setMessage("Check your email to confirm your account, then sign in.");
        }
        return;
      }
      const account = await api<{ role: string; owner_application_status?: string }>(
        "/auth/sync/",
        {
          method: "POST",
          body: JSON.stringify(
            accountPath === "owner" ? { owner_application: true } : {},
          ),
        },
      );
      if (account.owner_application_status) {
        window.sessionStorage.removeItem("farmrent-owner-application-pending");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode: "login" | "signup") {
    setMessage("");
    setMode(nextMode);
  }

  function chooseAccountPath(nextPath: AccountPath) {
    if (nextPath === "renter") {
      window.sessionStorage.removeItem("farmrent-owner-application-pending");
    }
    setMessage("");
    setAccountPath(nextPath);
  }

  return (
    <main className="auth-main">
      <div className="auth-layout">
        <section className="auth-story" aria-labelledby="auth-story-heading">
          <div className="auth-story__brand">
            <span className="auth-story__brand-mark" aria-hidden="true">
              <Sprout size={19} strokeWidth={2.2} />
            </span>
            <span>FarmRent <span className="auth-story__brand-divider">/</span> For every season</span>
          </div>

          <div className="auth-story__message">
            <p className="auth-story__eyebrow">Good work starts with good tools</p>
            <h2 id="auth-story-heading">Make room for a better growing season.</h2>
            <p className="auth-story__description">
              Find the equipment you need, connect with local owners, and keep
              your next job moving forward.
            </p>

            <ul className="auth-story__features">
              <li><span aria-hidden="true">01</span> Equipment close to home</li>
              <li><span aria-hidden="true">02</span> Clear dates and daily rates</li>
              <li><span aria-hidden="true">03</span> One place for every rental</li>
            </ul>
          </div>

          <svg
            className="auth-story__fields"
            viewBox="0 0 760 340"
            fill="none"
            aria-hidden="true"
            preserveAspectRatio="xMidYMax slice"
          >
            <path d="M-65 316C69 191 208 173 364 206c138 29 251 27 463-112" />
            <path d="M-64 345C75 211 212 198 365 229c137 28 256 26 463-105" />
            <path d="M-57 374C83 235 220 222 371 252c137 27 262 27 464-97" />
            <path d="M-40 402C98 263 231 249 380 278c138 26 264 25 466-89" />
            <path d="M6 426C125 291 248 277 390 304c137 26 268 23 469-78" />
          </svg>

          <div className="auth-story__footer">
            <span>Made for the people who grow.</span>
            <span>FarmRent · Rwanda</span>
          </div>
        </section>

        <section className="auth-panel" aria-labelledby="auth-heading">
          <div className="auth-panel__content">
            {!accountPath ? (
              <div className="auth-role-selection">
                <div className="auth-panel__intro">
                  <p className="eyebrow">A better season starts here</p>
                  <h1 id="auth-heading">How will you use FarmRent?</h1>
                  <p className="muted">
                    Choose the path that fits your work. You can sign in or create an account next.
                  </p>
                </div>

                <div className="auth-role-options" role="group" aria-label="Choose your FarmRent path">
                  <button
                    type="button"
                    className="auth-role-option"
                    onClick={() => chooseAccountPath("renter")}
                  >
                    <span className="auth-role-option__icon auth-role-option__icon--renter">
                      <CircleUserRound size={21} aria-hidden="true" />
                    </span>
                    <span className="auth-role-option__copy">
                      <strong>I'm a renter</strong>
                      <span>Find and rent agricultural equipment.</span>
                    </span>
                    <ArrowRight className="auth-role-option__arrow" size={19} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="auth-role-option"
                    onClick={() => chooseAccountPath("owner")}
                  >
                    <span className="auth-role-option__icon auth-role-option__icon--owner">
                      <Tractor size={21} aria-hidden="true" />
                    </span>
                    <span className="auth-role-option__copy">
                      <strong>I'm an equipment owner</strong>
                      <span>List equipment and receive rental requests.</span>
                    </span>
                    <ArrowRight className="auth-role-option__arrow" size={19} aria-hidden="true" />
                  </button>
                </div>

                <p className="auth-role-selection__note">
                  Owner accounts are reviewed. Your account stays a renter account until an administrator approves your application.
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="auth-back"
                  onClick={() => {
                    setAccountPath(null);
                    setMessage("");
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Change selection
                </button>

                <div className="auth-panel__intro">
                  <p className="eyebrow">
                    {accountPath === "owner" ? "Equipment owner access" : "Renter access"}
                  </p>
                  <h1 id="auth-heading">
                    {mode === "login" ? "Welcome back" : "Start with FarmRent"}
                  </h1>
                  <p className="muted">
                    {mode === "login"
                      ? "Sign in to pick up where your season left off."
                      : "Create an account to find or list farm equipment."}
                  </p>
                </div>

                <div className="auth-tabs" role="group" aria-label="Account access">
                  <button
                    type="button"
                    className={`auth-tab${mode === "login" ? " auth-tab--active" : ""}`}
                    aria-pressed={mode === "login"}
                    onClick={() => changeMode("login")}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    className={`auth-tab${mode === "signup" ? " auth-tab--active" : ""}`}
                    aria-pressed={mode === "signup"}
                    onClick={() => changeMode("signup")}
                  >
                    Create account
                  </button>
                </div>

                <form onSubmit={submit} className="auth-form">
                  <label className="auth-label" htmlFor="farmrent-email">Email address</label>
                  <div className="auth-input-wrap">
                    <Mail className="auth-input-icon" size={18} aria-hidden="true" />
                    <input
                      id="farmrent-email"
                      className="auth-input"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </div>

                  <label className="auth-label auth-label--password" htmlFor="farmrent-password">
                    Password
                  </label>
                  <div className="auth-input-wrap">
                    <LockKeyhole className="auth-input-icon" size={18} aria-hidden="true" />
                    <input
                      id="farmrent-password"
                      className="auth-input"
                      type="password"
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"}
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                    />
                  </div>

                  {message && (
                    <p className="auth-error" role="alert" aria-live="polite">
                      {message}
                    </p>
                  )}

                  <button className="auth-submit" disabled={busy} type="submit">
                    <span>
                      {busy
                        ? "Please wait…"
                        : mode === "login"
                          ? "Sign in to FarmRent"
                          : "Create your account"}
                    </span>
                    {!busy && <ArrowRight size={18} aria-hidden="true" />}
                  </button>
                </form>

                {accountPath === "owner" ? (
                  <p className="auth-role-note">
                    Your account will remain a renter account while your owner application is reviewed.
                  </p>
                ) : (
                  <p className="auth-role-note">
                    New accounts start as renters. Account roles are managed by trusted administrators.
                  </p>
                )}

                <div className="auth-security">
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span>Your account is protected with secure Supabase authentication.</span>
                </div>
              </>
            )}
          </div>
          <p className="auth-panel__copyright">© {new Date().getFullYear()} FarmRent</p>
        </section>
      </div>
    </main>
  );
}
