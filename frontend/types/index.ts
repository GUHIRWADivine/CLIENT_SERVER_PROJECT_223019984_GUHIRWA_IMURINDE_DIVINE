export type Role = "owner" | "renter" | "admin";

export type AccountProfile = {
  id: string;
  email: string;
  role: Role;
};

export type Equipment = {
  id: number;
  name: string;
  description: string;
  category: string;
  daily_rate: string;
  location: string;
  image_url: string;
  owner: string;
  owner_email: string;
  created_at: string;
};

export type RentalStatus = "pending" | "confirmed" | "cancelled";

export type Rental = {
  id: number;
  equipment: number;
  equipment_name: string;
  renter: string;
  renter_email: string;
  start_date: string;
  end_date: string;
  status: RentalStatus;
  created_at?: string;
};

export type RevenueRow = {
  equipment_id: number;
  equipment_name: string;
  confirmed_rental_days: number;
  revenue: string;
};

export type Page<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type Availability = {
  equipment: number;
  booked_ranges: { start_date: string; end_date: string }[];
};
