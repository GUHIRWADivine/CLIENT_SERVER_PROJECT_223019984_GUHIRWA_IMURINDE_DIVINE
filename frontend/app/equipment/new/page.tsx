"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { api } from "@/lib/api";

type EquipmentForm = {
  name: string;
  category: string;
  description: string;
  daily_rate: string;
  location: string;
  image_url: string;
};

const INITIAL_FORM: EquipmentForm = {
  name: "",
  category: "",
  description: "",
  daily_rate: "",
  location: "",
  image_url: "",
};

export default function NewEquipment() {
  const { profile, loading: authLoading } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const rate = Number(form.daily_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError("Enter a daily rate greater than zero.");
      return;
    }

    setBusy(true);
    try {
      await api("/equipment/", {
        method: "POST",
        body: JSON.stringify({ ...form, daily_rate: rate }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save equipment.");
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) return <main className="page-main"><p role="status">Checking account…</p></main>;
  if (profile?.role !== "owner" && profile?.role !== "admin") {
    return (
      <main className="page-main">
        <div className="notice notice--error" role="alert">
          Only equipment owners can create listings.{" "}
          {!profile && <Link className="text-link" href="/login">Sign in</Link>}
        </div>
      </main>
    );
  }

  return (
    <main className="page-main">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-link">← Back to dashboard</Link>
        <section className="panel mt-4">
          <p className="eyebrow">Share your equipment</p>
          <h1 className="mt-2 text-3xl font-bold">Create a listing</h1>
          <p className="muted mt-2">Add accurate details so renters know what to expect.</p>
          <form onSubmit={submit} className="mt-7 grid gap-5 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">
              Equipment name <span aria-hidden="true">*</span>
              <input
                className="field"
                required
                maxLength={160}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </label>
            <label className="field-label">
              Category
              <input
                className="field"
                maxLength={80}
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </label>
            <label className="field-label">
              Daily rate (USD) <span aria-hidden="true">*</span>
              <input
                className="field"
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.daily_rate}
                onChange={(event) => setForm({ ...form, daily_rate: event.target.value })}
              />
            </label>
            <label className="field-label sm:col-span-2">
              Location
              <input
                className="field"
                maxLength={160}
                value={form.location}
                onChange={(event) => setForm({ ...form, location: event.target.value })}
              />
            </label>
            <label className="field-label sm:col-span-2">
              Image URL
              <input
                className="field"
                type="url"
                value={form.image_url}
                onChange={(event) => setForm({ ...form, image_url: event.target.value })}
              />
            </label>
            <label className="field-label sm:col-span-2">
              Description
              <textarea
                className="field min-h-32"
                rows={5}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </label>
            {error && <p className="notice notice--error sm:col-span-2" role="alert">{error}</p>}
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button className="button" disabled={busy}>
                {busy ? "Publishing…" : "Publish listing"}
              </button>
              <Link className="button button--outline" href="/dashboard">Cancel</Link>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
