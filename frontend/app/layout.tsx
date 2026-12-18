import "./globals.css";
import Nav from "@/components/Nav";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "FarmRent | Equipment Rental", description: "Rent agricultural equipment with confidence." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Nav />{children}</body></html>;
}
