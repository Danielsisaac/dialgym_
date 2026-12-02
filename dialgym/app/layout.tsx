import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DialGym — Get your reps in before the real call",
  description: "Practice sales, service, recruiting, and other conversations with a role-aware AI partner.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
