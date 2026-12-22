"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import type { AccountProfile } from "@/types";

type AuthContextValue = {
  profile: AccountProfile | null;
  loading: boolean;
  notice: string;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setNotice("Could not restore your sign-in session.");
      setSession(data.session);
      if (!data.session) setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setNotice("");
      if (!nextSession) setLoading(false);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    api<AccountProfile>("/auth/sync/", {
      method: "POST",
      body: JSON.stringify({}),
    })
      .then((account) => {
        if (active) setProfile(account);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof Error) setNotice(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setNotice("Your session expired. Please sign in again.");
      setProfile(null);
      void supabase.auth.signOut();
    };
    window.addEventListener("farmrent:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("farmrent:unauthorized", handleUnauthorized);
  }, []);

  const value = useMemo(
    () => ({
      profile,
      loading,
      notice,
      refreshProfile: async () => {
        if (!session) return;
        const account = await api<AccountProfile>("/auth/sync/", {
          method: "POST",
          body: JSON.stringify({}),
        });
        setProfile(account);
      },
      signOut,
    }),
    [profile, loading, notice, session, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
