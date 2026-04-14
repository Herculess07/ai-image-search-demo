import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Web Search Chat",
  description: "Realtime AI chat with web image search.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
