"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { apiAllPages } from "@/lib/api";
import type { Rental } from "@/types";

export default function RentalHistory() {
  const { profile, loading: authLoading } = useAuth();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile || profile.role !== "renter") {
      if (!authLoading) setLoading(false);
      return;
    }
    let active = true;
    apiAllPages<Rental>("/rentals/")
      .then((results) => {
        if (active) setRentals(results);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load rental history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, authLoading]);

  if (authLoading || loading) {
    return <main className="page-main"><p role="status" className="notice notice--info">Loading rental history…</p></main>;
  }
  if (!profile) {
    return <main className="page-main"><div className="empty-state">Sign in to view your rentals. <Link className="text-link" href="/login">Sign in</Link></div></main>;
  }
  if (profile.role !== "renter") {
    return <main className="page-main"><div className="empty-state">Rental history is available to renter accounts. <Link className="text-link" href="/dashboard">Go to dashboard</Link></div></main>;
  }

  const count = (status: Rental["status"]) => rentals.filter((rental) => rental.status === status).length;

  return (
    <main className="page-main">
      <div className="section-heading">
        <div><p className="eyebrow">Your activity</p><h1 className="text-3xl font-bold sm:text-4xl">Rental history</h1></div>
        <Link className="button" href="/equipment">Browse equipment</Link>
      </div>
      {error && <p className="notice notice--error mb-5" role="alert">{error}</p>}
      {!error && (
        <>
          <div className="stat-grid mb-7">
            <div className="stat-card"><p>Total rentals</p><strong>{rentals.length}</strong></div>
            <div className="stat-card"><p>Pending</p><strong>{count("pending")}</strong></div>
            <div className="stat-card"><p>Confirmed</p><strong>{count("confirmed")}</strong></div>
            <div className="stat-card"><p>Cancelled</p><strong>{count("cancelled")}</strong></div>
          </div>
          {rentals.length === 0 ? (
            <div className="empty-state">No bookings yet. Find equipment for your next job.</div>
          ) : (
            <div className="data-list">
              {rentals.map((rental) => (
                <article className="data-row" key={rental.id}>
                  <div>
                    <Link href={`/equipment/${rental.equipment}`} className="font-bold hover:underline">{rental.equipment_name}</Link>
                    <p className="muted mt-1 text-sm">Rental dates: {rental.start_date} to {rental.end_date}</p>
                    <p className="muted mt-1 text-sm">Booking #{rental.id}</p>
                  </div>
                  <span className={`status-badge status-badge--${rental.status}`}>{rental.status}</span>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
