"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";

export default function Nav() {
  const { profile, loading, notice, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const router = useRouter();
  const canManage = profile?.role === "owner" || profile?.role === "admin";

  async function logout() {
    setLogoutError("");
    try {
      await signOut();
      setMenuOpen(false);
      router.push("/");
      router.refresh();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not log out.");
    }
  }

  return (
    <>
      <header className="site-header">
        <nav className="site-nav page-shell" aria-label="Main navigation">
          <Link href="/" className="brand" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" aria-hidden="true">F</span>
            <span>FarmRent</span>
          </Link>
          <button
            className="mobile-menu-button"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="primary-links"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
          <div
            id="primary-links"
            className={`nav-links${menuOpen ? " nav-links--open" : ""}`}
          >
            <Link href="/equipment" onClick={() => setMenuOpen(false)}>Equipment</Link>
            {profile && (
              <>
                <Link href="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link>
                {canManage ? (
                  <Link href="/equipment/new" onClick={() => setMenuOpen(false)}>List equipment</Link>
                ) : (
                  <Link href="/rentals" onClick={() => setMenuOpen(false)}>My rentals</Link>
                )}
              </>
            )}
            {loading ? (
              <span className="muted nav-account">Checking account…</span>
            ) : profile ? (
              <div className="nav-account">
                <span className="nav-user">{profile.email}</span>
                <button className="button button--outline button--small" onClick={logout}>
                  Log out
                </button>
              </div>
            ) : (
              <Link className="button button--small" href="/login">Sign in</Link>
            )}
          </div>
        </nav>
        {(notice || logoutError) && (
          <div className="page-shell nav-notice">
            <p className="notice notice--error" role="status">{logoutError || notice}</p>
            {!profile && <Link href="/login" className="text-link">Sign in</Link>}
          </div>
        )}
      </header>
    </>
  );
}
