import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: "FlyBY", template: "%s · FlyBY" },
  description: "One FlyBY profile for every venue in the world. Scan, play, show off.",
  applicationName: "FlyBY",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0b0a09" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Brand font. Swap for self-hosted files (next/font/local) when the brand font files are available. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
