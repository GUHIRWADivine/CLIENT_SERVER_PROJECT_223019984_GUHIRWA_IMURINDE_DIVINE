import { supabase } from "./supabase";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const validationMessage = Object.values(body).flatMap((value: unknown) => Array.isArray(value) ? value : []).find((value): value is string => typeof value === "string");
    const message = body.detail || validationMessage || `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}
