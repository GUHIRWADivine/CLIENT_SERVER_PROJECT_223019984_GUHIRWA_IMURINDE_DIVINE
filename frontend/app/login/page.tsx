"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";

type Role = "owner" | "renter";

function isRole(value: unknown): value is Role {
  return value === "owner" || value === "renter";
}

export default function Login() {
  const [mode, setMode] = useState<"login"|"signup">("login");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("renter");
  const [roleSelected, setRoleSelected] = useState(false);
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const result = mode === "signup"
        ? await supabase.auth.signUp({ email, password, options: { data: { role } } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      const session = result.data.session;
      if (!session) { setMessage("Check your email to confirm your account, then sign in."); return; }
      const savedRole = session.user.user_metadata?.role;
      const roleToSync = mode === "signup" || roleSelected ? role : isRole(savedRole) ? savedRole : undefined;
      await api("/auth/sync/", { method: "POST", body: JSON.stringify(roleToSync ? { role: roleToSync } : {}) });
      router.push("/dashboard"); router.refresh();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Authentication failed."); }
    finally { setBusy(false); }
  }
  return <main className="container max-w-md py-12"><div className="card">
    <h1 className="text-2xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
    <p className="mt-1 text-sm text-slate-500">Secure sign-in powered by Supabase.</p>
    <form onSubmit={submit} className="mt-6 space-y-4">
      <label className="block text-sm font-medium">Email<input className="field mt-1" type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      <label className="block text-sm font-medium">Password<input className="field mt-1" type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)} /></label>
      <label className="block text-sm font-medium">Account role<select className="field mt-1" value={role} onChange={e=>{setRole(e.target.value as Role);setRoleSelected(true);}}><option value="renter">Renter</option><option value="owner">Equipment owner</option></select></label>
      {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
      <button disabled={busy} className="btn w-full">{busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}</button>
    </form>
    <button className="mt-4 text-sm text-green-800 underline" onClick={()=>setMode(mode==="login"?"signup":"login")}>{mode==="login"?"Need an account? Sign up":"Already registered? Log in"}</button>
  </div></main>;
}
