import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Codex Gateway",
  description: "Private OpenAI API gateway for Codex-compatible clients"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{
        margin: 0,
        padding: "48px 24px",
        fontFamily: "system-ui, sans-serif",
        background: "#0b1020",
        color: "#e5e7eb"
      }}>
        {children}
      </body>
    </html>
  );
}