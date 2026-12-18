export type Role = "owner" | "renter" | "admin";
export type Equipment = {
  id: number; name: string; description: string; category: string;
  daily_rate: string; location: string; image_url: string; owner: string;
  owner_email: string; created_at: string;
};
export type Rental = {
  id: number; equipment: number; equipment_name: string; renter: string;
  renter_email: string; start_date: string; end_date: string; status: string;
};
export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };
