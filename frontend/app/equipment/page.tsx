"use client";

import { useEffect, useMemo, useState } from "react";
import EquipmentCard from "@/components/EquipmentCard";
import { apiAllPages } from "@/lib/api";
import type { Equipment } from "@/types";

const PAGE_SIZE = 9;

export default function EquipmentListing() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [location, setLocation] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiAllPages<Equipment>("/equipment/")
      .then((results) => {
        if (active) setItems(results);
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

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category).filter(Boolean))).sort(),
    [items],
  );
  const locations = useMemo(
    () => Array.from(new Set(items.map((item) => item.location).filter(Boolean))).sort(),
    [items],
  );
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        !query ||
        [item.name, item.description, item.category, item.location]
          .some((value) => value.toLowerCase().includes(query));
      return matchesQuery &&
        (!category || item.category === category) &&
        (!location || item.location === location);
    });
  }, [items, search, category, location]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function updateFilter(update: () => void) {
    update();
    setPage(1);
  }

  return (
    <main className="page-main">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Browse local listings</p>
          <h1 className="text-3xl font-bold sm:text-4xl">Farm equipment</h1>
          <p className="muted mt-3">Search equipment and find the right fit for your work.</p>
        </div>
      </div>

      <section className="filter-panel" aria-label="Filter equipment">
        <div className="filter-grid">
          <label className="field-label">
            Search
            <input
              className="field"
              type="search"
              placeholder="Name, category or location"
              value={search}
              onChange={(event) => updateFilter(() => setSearch(event.target.value))}
            />
          </label>
          <label className="field-label">
            Category
            <select
              className="field"
              value={category}
              onChange={(event) => updateFilter(() => setCategory(event.target.value))}
            >
              <option value="">All categories</option>
              {categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="field-label">
            Location
            <select
              className="field"
              value={location}
              onChange={(event) => updateFilter(() => setLocation(event.target.value))}
            >
              <option value="">All locations</option>
              {locations.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <button
            type="button"
            className="button button--outline self-end"
            onClick={() => {
              setSearch("");
              setCategory("");
              setLocation("");
              setPage(1);
            }}
          >
            Clear filters
          </button>
        </div>
      </section>

      {loading && <p className="notice notice--info" role="status">Loading equipment…</p>}
      {error && (
        <div className="notice notice--error" role="alert">
          Could not load equipment. Sign in if your session has expired. {error}
        </div>
      )}
      {!loading && !error && visible.length === 0 && (
        <div className="empty-state">
          {items.length === 0 ? "No equipment has been listed yet." : "No listings match these filters."}
        </div>
      )}
      {!loading && !error && visible.length > 0 && (
        <>
          <p className="muted mb-4">{filtered.length} listing{filtered.length === 1 ? "" : "s"} found</p>
          <div className="equipment-grid">
            {visible.map((item) => <EquipmentCard key={item.id} item={item} />)}
          </div>
          {pageCount > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Equipment pages">
              <button
                type="button"
                className="button button--outline"
                disabled={page === 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </button>
              <span aria-live="polite">Page {page} of {pageCount}</span>
              <button
                type="button"
                className="button button--outline"
                disabled={page === pageCount}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
