import { supabase } from "./supabase";
import type { Page } from "@/types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function messageFromBody(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const record = body as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;

  for (const value of Object.values(record)) {
    if (typeof value === "string") return value;
    if (Array.isArray(value)) {
      const message = value.find((item): item is string => typeof item === "string");
      if (message) return message;
    }
  }
  return fallback;
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw new Error(sessionError.message);

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (data.session?.access_token) {
    headers.set("Authorization", `Bearer ${data.session.access_token}`);
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...options,
    headers,
  });

  let body: unknown = {};
  try {
    body = await response.json();
  } catch {
    body = {};
  }

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event("farmrent:unauthorized"));
    }
    throw new ApiError(
      messageFromBody(body, `Request failed (${response.status})`),
      response.status,
    );
  }
  return body as T;
}

export async function apiAllPages<T>(path: string): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  let total = Number.POSITIVE_INFINITY;
  const separator = path.includes("?") ? "&" : "?";

  while (results.length < total) {
    const response = await api<Page<T>>(`${path}${separator}page=${page}`);
    results.push(...response.results);
    total = response.count;
    if (!response.next) break;
    page += 1;
  }
  return results;
}
