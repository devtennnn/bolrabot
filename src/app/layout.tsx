import type { Metadata, Viewport } from "next";
import { Inter, Kantumruy_Pro } from "next/font/google";
import { LocaleProvider } from "@/i18n/client";
import { getLocale, getT } from "@/i18n/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const kantumruy = Kantumruy_Pro({ subsets: ["khmer", "latin"], variable: "--font-kantumruy" });

// viewport-fit=cover lets the bottom tab bar pad itself clear of the iPhone home indicator.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#ffffff" };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: { default: t.meta.title, template: "%s · BolraBot" }, description: t.meta.description };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${inter.variable} ${kantumruy.variable}`}>
      <body className="min-h-screen font-sans">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
