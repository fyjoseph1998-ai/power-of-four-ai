import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Power of Four AI",
  description: "Learn, practice, build, and grow with Power of Four AI.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
