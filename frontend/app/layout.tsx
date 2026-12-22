import "./globals.css";
import Nav from "@/components/Nav";
import { AuthProvider } from "@/components/AuthProvider";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "FarmRent | Agricultural Equipment Rental",
  description: "Rent trusted agricultural equipment from farms near you.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Nav />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
