"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Equipment, Page } from "@/types";

export default function Home() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { api<Page<Equipment>>("/equipment/").then(d => setItems(d.results)).catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);
  return <main className="container py-10">
    <section className="mb-8 rounded-2xl bg-green-900 p-8 text-white">
      <p className="mb-2 text-sm uppercase tracking-widest text-green-200">Agriculture made easier</p>
      <h1 className="text-3xl font-bold md:text-4xl">Find the right equipment for your farm.</h1>
      <p className="mt-3 max-w-xl text-green-100">Discover tractors, harvesters and essential farm tools available to rent.</p>
      <Link href="/dashboard" className="mt-5 inline-block rounded-lg bg-white px-4 py-2 font-semibold text-green-900">Open dashboard</Link>
    </section>
    <div className="mb-5 flex items-center justify-between"><h2 className="text-2xl font-bold">Available equipment</h2><Link className="text-green-800 underline" href="/equipment/new">List equipment</Link></div>
    {loading && <p className="card">Loading equipment…</p>}
    {error && <p role="alert" className="card text-red-700">Could not load equipment: {error}. Please sign in and try again.</p>}
    {!loading && !error && items.length === 0 && <p className="card text-slate-500">No equipment listed yet.</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(item => <article className="card" key={item.id}>
      <div className="mb-4 flex h-36 items-center justify-center rounded-lg bg-green-50 text-5xl">🚜</div>
      <p className="text-xs uppercase tracking-wide text-green-700">{item.category || "Farm equipment"}</p>
      <h3 className="mt-1 text-lg font-bold">{item.name}</h3><p className="mt-1 text-sm text-slate-500">{item.location}</p>
      <p className="mt-3 font-semibold">${item.daily_rate} <span className="font-normal text-slate-500">/ day</span></p>
      <Link href={`/equipment/${item.id}`} className="mt-4 inline-block text-sm font-semibold text-green-800 underline">View details →</Link>
    </article>)}</div>
  </main>;
}
