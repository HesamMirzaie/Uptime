import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UptimeHQ Lite",
  description: "A local view of your monitored endpoints.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
