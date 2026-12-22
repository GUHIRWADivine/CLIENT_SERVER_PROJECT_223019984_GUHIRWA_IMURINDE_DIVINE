"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import RevenueChart from "@/components/RevenueChart";
import { api, apiAllPages } from "@/lib/api";
import type { Equipment, Rental, RevenueRow } from "@/types";

function StatusBadge({ status }: { status: Rental["status"] }) {
  return <span className={`status-badge status-badge--${status}`}>{status}</span>;
}

export default function Dashboard() {
  const { profile, loading: authLoading } = useAuth();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [revenue, setRevenue] = useState<RevenueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyRental, setBusyRental] = useState<number | null>(null);
  const ownerView = profile?.role === "owner" || profile?.role === "admin";

  const loadDashboard = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError("");
    try {
      if (profile.role === "owner" || profile.role === "admin") {
        const [rentalRows, equipmentRows, revenueRows] = await Promise.all([
          apiAllPages<Rental>("/rentals/"),
          apiAllPages<Equipment>("/equipment/"),
          api<RevenueRow[]>("/analytics/revenue/"),
        ]);
        setRentals(rentalRows);
        setEquipment(equipmentRows.filter((item) => profile.role === "admin" || item.owner === profile.id));
        setRevenue(revenueRows);
      } else {
        const rentalRows = await apiAllPages<Rental>("/rentals/");
        setRentals(rentalRows);
        setEquipment([]);
        setRevenue([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (!authLoading && profile) void loadDashboard();
    else if (!authLoading) setLoading(false);
  }, [authLoading, profile, loadDashboard]);

  async function cancelRental(rental: Rental) {
    setActionError("");
    setBusyRental(rental.id);
    try {
      const updated = await api<Rental>(`/rentals/${rental.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      });
      setRentals((current) => current.map((item) => item.id === rental.id ? updated : item));
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not cancel rental.");
    } finally {
      setBusyRental(null);
    }
  }

  if (authLoading || loading) {
    return <main className="page-main"><p className="notice notice--info" role="status">Loading your dashboard…</p></main>;
  }
  if (!profile) {
    return (
      <main className="page-main">
        <div className="empty-state">
          <h1 className="text-2xl font-bold">Sign in to view your dashboard</h1>
          <Link className="button mt-5" href="/login">Sign in</Link>
        </div>
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-main">
        <p className="notice notice--error" role="alert">{error}</p>
        <button className="button mt-4" onClick={() => void loadDashboard()}>Try again</button>
      </main>
    );
  }

  const pending = rentals.filter((rental) => rental.status === "pending").length;
  const confirmed = rentals.filter((rental) => rental.status === "confirmed").length;
  const cancelled = rentals.filter((rental) => rental.status === "cancelled").length;
  const revenueTotal = revenue.reduce((total, row) => total + Number(row.revenue), 0);

  return (
    <main className="page-main">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{ownerView ? "Owner workspace" : "Renter workspace"}</p>
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Welcome, {profile.email}</h1>
          <p className="muted mt-2">Manage your FarmRent activity and bookings.</p>
        </div>
        {ownerView ? (
          <Link className="button" href="/equipment/new">+ List equipment</Link>
        ) : (
          <Link className="button" href="/equipment">Find equipment</Link>
        )}
      </div>

      {actionError && <p className="notice notice--error mb-5" role="alert">{actionError}</p>}

      <section className="stat-grid" aria-label="Rental summary">
        {ownerView && <div className="stat-card"><p>Total equipment</p><strong>{equipment.length}</strong></div>}
        <div className="stat-card"><p>Total rentals</p><strong>{rentals.length}</strong></div>
        <div className="stat-card"><p>{ownerView ? "Incoming requests" : "Pending bookings"}</p><strong>{pending}</strong></div>
        <div className="stat-card"><p>Confirmed rentals</p><strong>{confirmed}</strong></div>
        <div className="stat-card"><p>Cancelled rentals</p><strong>{cancelled}</strong></div>
        {ownerView && (
          <div className="stat-card">
            <p>Estimated revenue</p>
            <strong>${revenueTotal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
          </div>
        )}
      </section>

      {ownerView && (
        <section className="panel mt-8">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Equipment performance</p>
              <h2>Estimated revenue by equipment</h2>
            </div>
            <span className="muted text-sm">Estimate only · payments are not tracked</span>
          </div>
          <RevenueChart rows={revenue} />
        </section>
      )}

      {ownerView && (
        <section className="mt-8">
          <div className="section-heading">
            <div><p className="eyebrow">Your inventory</p><h2>Manage equipment</h2></div>
          </div>
          {equipment.length === 0 ? (
            <div className="empty-state">No equipment listed yet. Add your first listing to get started.</div>
          ) : (
            <div className="equipment-grid">
              {equipment.map((item) => (
                <article className="panel" key={item.id}>
                  <p className="eyebrow">{item.category || "Farm equipment"}</p>
                  <h3 className="mt-2 text-lg font-bold">{item.name}</h3>
                  <p className="muted mt-1">{item.location}</p>
                  <p className="mt-3 font-semibold">${item.daily_rate} / day</p>
                  <div className="mt-4 flex gap-4">
                    <Link className="text-link" href={`/equipment/${item.id}`}>View</Link>
                    <Link className="text-link" href={`/equipment/${item.id}/edit`}>Edit</Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="mt-8">
        <div className="section-heading">
          <div><p className="eyebrow">{ownerView ? "Rental management" : "Your bookings"}</p><h2>{ownerView ? "Incoming rentals" : "Rental history"}</h2></div>
          {!ownerView && <Link className="text-link" href="/rentals">View all rentals →</Link>}
        </div>
        {rentals.length === 0 ? (
          <div className="empty-state">
            No rentals yet. <Link className="text-link" href="/equipment">Browse equipment</Link>
          </div>
        ) : (
          <div className="data-list">
            {rentals.map((rental) => (
              <article className="data-row" key={rental.id}>
                <div>
                  <Link href={`/equipment/${rental.equipment}`} className="font-bold hover:underline">
                    {rental.equipment_name}
                  </Link>
                  <p className="muted mt-1 text-sm">{rental.start_date} → {rental.end_date}</p>
                  {ownerView && <p className="muted mt-1 text-sm">Renter: {rental.renter_email}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={rental.status} />
                  {rental.status !== "cancelled" && (
                    <button
                      className="button button--outline button--small"
                      disabled={busyRental === rental.id}
                      onClick={() => void cancelRental(rental)}
                    >
                      {busyRental === rental.id ? "Updating…" : "Cancel"}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        {ownerView && <p className="muted mt-3 text-sm">Rental updates are limited to cancellation by the current API.</p>}
      </section>
    </main>
  );
}
