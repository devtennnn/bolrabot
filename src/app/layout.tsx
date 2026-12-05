import type { Metadata } from "next";
import { Inter, Kantumruy_Pro } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const kantumruy = Kantumruy_Pro({ subsets: ["khmer"], variable: "--font-kantumruy" });

export const metadata: Metadata = {
  title: { default: "BolraBot — Build Telegram bots without code", template: "%s · BolraBot" },
  description: "Paste your bot token, pick features, and your Telegram bot is live in minutes. No code needed.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${kantumruy.variable}`}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
