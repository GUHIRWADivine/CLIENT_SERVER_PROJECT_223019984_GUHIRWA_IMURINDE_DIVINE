"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type { Rental, Page } from "@/types";

export default function Dashboard() {
  const [rentals,setRentals]=useState<Rental[]>([]); const [role,setRole]=useState("");
  const [error,setError]=useState(""); const [loading,setLoading]=useState(true);
  useEffect(()=>{(async()=>{
    try {
      const {data}=await supabase.auth.getUser();
      if (!data.user) { setError("Please log in to view your dashboard."); return; }
      const profile=await api<{role:string}>("/auth/sync/",{method:"POST",body:JSON.stringify({})});
      setRole(profile.role);
      const result=await api<Page<Rental>>("/rentals/");
      setRentals(result.results);
    } catch(e) {setError(e instanceof Error?e.message:"Could not load dashboard.");}
    finally {setLoading(false);}
  })();},[]);
  return <main className="container py-10">
    <div className="mb-7 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">Dashboard</h1><p className="text-slate-500">Your FarmRent activity · {role}</p></div>{role==="owner"&&<Link className="btn" href="/equipment/new">+ Add equipment</Link>}</div>
    {loading&&<p className="card">Loading dashboard…</p>}
    {error&&<p role="alert" className="card text-red-700">{error} <Link href="/login" className="underline">Sign in</Link></p>}
    {!loading&&!error&&<><div className="mb-6 grid gap-4 sm:grid-cols-3"><div className="card"><p className="text-sm text-slate-500">My rentals / bookings</p><p className="text-3xl font-bold">{rentals.length}</p></div><div className="card"><p className="text-sm text-slate-500">Account type</p><p className="text-2xl font-bold capitalize">{role}</p></div><div className="card"><p className="text-sm text-slate-500">Quick action</p><Link className="font-semibold text-green-800 underline" href="/">Browse equipment</Link></div></div>
    <h2 className="mb-3 text-xl font-bold">Recent rentals</h2>{rentals.length===0?<p className="card text-slate-500">No rentals yet.</p>:<div className="space-y-3">{rentals.map(r=><div className="card flex flex-wrap justify-between gap-2" key={r.id}><div><b>{r.equipment_name}</b><p className="text-sm text-slate-500">{r.start_date} → {r.end_date}</p></div><span className="text-sm capitalize">{r.status}</span></div>)}</div>}</>}
  </main>;
}
