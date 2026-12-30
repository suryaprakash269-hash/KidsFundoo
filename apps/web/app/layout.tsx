import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KidsFundoo | Playful number games",
  description: "A bright, playful place to pop, feed, and match.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
