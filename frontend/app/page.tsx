"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import EquipmentCard from "@/components/EquipmentCard";
import { apiAllPages } from "@/lib/api";
import type { Equipment } from "@/types";
import { useAuth } from "@/components/AuthProvider";

export default function Home() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiAllPages<Equipment>("/equipment/")
      .then((equipment) => {
        if (active) setItems(equipment.slice(0, 3));
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load equipment.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="page-main">
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow text-green-200">Better tools. Stronger harvests.</p>
          <h1>Farm work runs smoother with the right equipment.</h1>
          <p>
            Find reliable agricultural equipment from local owners, book the
            dates you need, and keep your season moving.
          </p>
          <div className="hero-actions">
            <Link href="/equipment" className="button button--light">
              Explore equipment
            </Link>
            {!profile && (
              <Link href="/login" className="button button--outline">
                Join FarmRent
              </Link>
            )}
            {(profile?.role === "owner" || profile?.role === "admin") && (
              <Link href="/equipment/new" className="button button--outline">
                List your equipment
              </Link>
            )}
          </div>
          <div className="hero-stats">
            <div className="hero-stat"><strong>Local</strong><span>Equipment near your farm</span></div>
            <div className="hero-stat"><strong>Flexible</strong><span>Choose your rental dates</span></div>
            <div className="hero-stat"><strong>Simple</strong><span>One place to manage rentals</span></div>
          </div>
        </div>
      </section>

      <section className="mt-10 sm:mt-14">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Ready when you are</p>
            <h2>Featured equipment</h2>
          </div>
          <Link href="/equipment" className="text-link">Browse all equipment →</Link>
        </div>
        {loading && <p className="notice notice--info" role="status">Loading equipment…</p>}
        {error && (
          <div className="notice notice--error" role="alert">
            Equipment requires a signed-in account. {error}{" "}
            <Link href="/login" className="text-link">Sign in to browse.</Link>
          </div>
        )}
        {!loading && !error && items.length === 0 && (
          <div className="empty-state">No equipment has been listed yet. Check back soon.</div>
        )}
        {!loading && !error && items.length > 0 && (
          <div className="equipment-grid">
            {items.map((item) => <EquipmentCard key={item.id} item={item} />)}
          </div>
        )}
      </section>
    </main>
  );
}
