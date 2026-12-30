import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PurpleTune: Find your music", template: "%s | PurpleTune" },
  description: "Cari, temukan, dan atur video musik YouTube lewat teks, suara, atau foto daftar lagu.",
};
export const viewport: Viewport = { themeColor: "#0b0714", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
