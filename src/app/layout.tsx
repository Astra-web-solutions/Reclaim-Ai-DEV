import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ReclaimProvider } from "@/components/ReclaimProvider";
import { AppShell } from "@/components/AppShell";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Reclaim AI — Get paid what you are owed, with proof",
  description:
    "MSMED Act delayed-payment recovery copilot for Indian micro and small suppliers. Pure deterministic engine, confirm gate, and grounded AI follow-ups.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased">
        <AuthProvider>
          <ReclaimProvider>
            <AppShell>{children}</AppShell>
          </ReclaimProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
