import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import { MiniShopApp } from "@/components/mini-shop";
import { loadMiniShop } from "@/lib/mini-shop";
import { shopText } from "@/modules/shop";

export const metadata: Metadata = { title: "Shop", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The shop's Telegram Mini App: opened from the bot's "Open the shop" button or the button beside the message box. */
export default async function MiniShopPage({ params }: PageProps<"/shop/[botId]">) {
  const { botId } = await params;
  const shop = await loadMiniShop(botId);
  if (!shop) notFound();
  const lang = shop.config.lang === "en" ? "en" : "km";
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      <MiniShopApp
        botId={shop.bot.id}
        name={shop.bot.name}
        username={shop.bot.username}
        intro={String(shop.config.intro ?? "")}
        currency={shop.config.currency === "KHR" ? "KHR" : "USD"}
        lang={lang}
        L={shopText(lang)}
        products={shop.products}
      />
    </>
  );
}
