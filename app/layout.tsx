import type { Metadata } from "next";
import { DM_Mono, Space_Grotesk } from "next/font/google";
import { RefreshOnInterval } from "./ui/refresh-on-interval";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
});

export const metadata: Metadata = {
  title: "UptimeHQ Lite",
  description: "A clear view of your monitored endpoints.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${dmMono.variable}`}>
      <body>
        <RefreshOnInterval />
        {children}
      </body>
    </html>
  );
}
