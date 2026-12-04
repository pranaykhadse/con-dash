import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Con Dash — Construction & Interior Project Management",
  description: "BOQ, daily site progress, purchases, materials and costs in one place.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d97706" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
