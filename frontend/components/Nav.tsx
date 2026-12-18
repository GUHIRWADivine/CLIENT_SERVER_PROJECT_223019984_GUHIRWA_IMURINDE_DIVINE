"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

export default function Nav() {
  const [email, setEmail] = useState("");
  const router = useRouter();
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email || ""));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user?.email || ""));
    return () => listener.subscription.unsubscribe();
  }, []);
  async function logout() { await supabase.auth.signOut(); router.push("/login"); router.refresh(); }
  return <header className="border-b bg-white"><nav className="container flex items-center justify-between py-4">
    <Link href="/" className="text-xl font-bold text-green-800">🌾 FarmRent</Link>
    <div className="flex items-center gap-4 text-sm">
      <Link href="/">Equipment</Link><Link href="/dashboard">Dashboard</Link>
      {email ? <><span className="hidden sm:inline text-slate-500">{email}</span><button onClick={logout} className="btn-secondary">Log out</button></> : <Link href="/login">Login</Link>}
    </div>
  </nav></header>;
}
