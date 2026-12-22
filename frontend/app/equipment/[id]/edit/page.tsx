"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/AuthProvider";
import { api } from "@/lib/api";
import type { Equipment } from "@/types";

type EquipmentForm = {
  name: string;
  category: string;
  description: string;
  daily_rate: string;
  location: string;
  image_url: string;
};

export default function EditEquipment() {
  const { id } = useParams<{ id: string }>();
  const { profile, loading: authLoading } = useAuth();
  const [item, setItem] = useState<Equipment | null>(null);
  const [form, setForm] = useState<EquipmentForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!/^\d+$/.test(id)) {
      setError("Invalid equipment ID.");
      setLoading(false);
      return;
    }
    let active = true;
    api<Equipment>(`/equipment/${id}/`)
      .then((equipment) => {
        if (!active) return;
        setItem(equipment);
        setForm({
          name: equipment.name,
          category: equipment.category || "",
          description: equipment.description || "",
          daily_rate: equipment.daily_rate,
          location: equipment.location || "",
          image_url: equipment.image_url || "",
        });
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load listing.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const canManage = Boolean(
    item &&
    profile &&
    (profile.role === "admin" ||
      (profile.role === "owner" && profile.id === item.owner)),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    const rate = Number(form.daily_rate);
    if (!Number.isFinite(rate) || rate <= 0) {
      setError("Enter a daily rate greater than zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/equipment/${id}/`, {
        method: "PATCH",
        body: JSON.stringify({ ...form, daily_rate: rate }),
      });
      router.push(`/equipment/${id}`);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update listing.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this equipment listing? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/equipment/${id}/`, { method: "DELETE" });
      router.push("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete listing.");
    } finally {
      setBusy(false);
    }
  }

  if (loading || authLoading) {
    return <main className="page-main"><p role="status">Loading listing…</p></main>;
  }
  if (error && !item) {
    return <main className="page-main"><p className="notice notice--error" role="alert">{error}</p></main>;
  }
  if (!item || !form || !canManage) {
    return (
      <main className="page-main">
        <p className="notice notice--error" role="alert">
          You do not have permission to manage this listing.
        </p>
      </main>
    );
  }

  const setField = (key: keyof EquipmentForm, value: string) =>
    setForm((current) => current ? { ...current, [key]: value } : current);

  return (
    <main className="page-main">
      <div className="mx-auto max-w-3xl">
        <Link href={`/equipment/${id}`} className="text-link">← Back to listing</Link>
        <section className="panel mt-4">
          <p className="eyebrow">Owner tools</p>
          <h1 className="mt-2 text-3xl font-bold">Edit {item.name}</h1>
          <form onSubmit={submit} className="mt-7 grid gap-5 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">Equipment name
              <input className="field" required maxLength={160} value={form.name} onChange={(event) => setField("name", event.target.value)} />
            </label>
            <label className="field-label">Category
              <input className="field" maxLength={80} value={form.category} onChange={(event) => setField("category", event.target.value)} />
            </label>
            <label className="field-label">Daily rate (USD)
              <input className="field" type="number" required min="0.01" step="0.01" value={form.daily_rate} onChange={(event) => setField("daily_rate", event.target.value)} />
            </label>
            <label className="field-label sm:col-span-2">Location
              <input className="field" maxLength={160} value={form.location} onChange={(event) => setField("location", event.target.value)} />
            </label>
            <label className="field-label sm:col-span-2">Image URL
              <input className="field" type="url" value={form.image_url} onChange={(event) => setField("image_url", event.target.value)} />
            </label>
            <label className="field-label sm:col-span-2">Description
              <textarea className="field min-h-32" rows={5} value={form.description} onChange={(event) => setField("description", event.target.value)} />
            </label>
            {error && <p className="notice notice--error sm:col-span-2" role="alert">{error}</p>}
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <button className="button" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
              <button type="button" className="button button--outline" disabled={busy} onClick={remove}>
                Delete listing
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
