import type { Metadata, Viewport } from "next";
import { Inter, Kantumruy_Pro } from "next/font/google";
import { LocaleProvider } from "@/i18n/client";
import { getLocale, getT } from "@/i18n/server";
import { config } from "@/lib/config";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const kantumruy = Kantumruy_Pro({ subsets: ["khmer", "latin"], variable: "--font-kantumruy" });

// viewport-fit=cover lets the bottom tab bar pad itself clear of the iPhone home indicator.
export const viewport: Viewport = { viewportFit: "cover", themeColor: "#ffffff" };

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    metadataBase: new URL(config.appUrl()),
    title: { default: t.meta.title, template: "%s · KHGRAM" },
    description: t.meta.description,
    applicationName: "KHGRAM",
    keywords: ["KHGRAM", "Telegram bot", "no-code", "Cambodia", "KHQR", "chatbot", "shop bot", "បង្កើត bot", "Telegram Bot កម្ពុជា"],
    openGraph: {
      type: "website",
      siteName: "KHGRAM",
      title: t.meta.title,
      description: t.meta.description,
      locale: locale === "en" ? "en_US" : "km_KH",
      alternateLocale: locale === "en" ? ["km_KH"] : ["en_US"],
    },
    twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description },
    appleWebApp: { title: "KHGRAM" },
    formatDetection: { telephone: false },
  };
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
