import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Power of Four AI",
  description: "Uma plataforma para aprender, praticar e crescer com Inteligência Artificial.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
