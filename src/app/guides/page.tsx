import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { GUIDES } from "@/content/guides";
import { getT } from "@/i18n/server";
import { config } from "@/lib/config";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t.guides.title,
    description: t.guides.description,
    alternates: { canonical: "/guides" },
    openGraph: { type: "website", siteName: "KHGRAM", title: t.guides.title, description: t.guides.description, url: "/guides", images: [{ url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "KHGRAM" }] },
  };
}

export default async function GuidesPage() {
  const { t } = await getT();
  const G = t.guides;
  const base = config.appUrl();
  return (
    <div className="min-h-screen bg-white">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: G.title,
          itemListElement: GUIDES.map((g, i) => ({ "@type": "ListItem", position: i + 1, url: `${base}/guides/${g.slug}`, name: g.title })),
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-5 py-16 sm:py-20">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{G.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{G.intro}</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {GUIDES.map((g) => (
            <Link
              key={g.slug}
              href={`/guides/${g.slug}`}
              lang="km"
              className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-500/10"
            >
              <span className="text-3xl">{g.emoji}</span>
              <h2 className="mt-4 text-lg font-semibold leading-snug text-slate-900 group-hover:text-brand-700">{g.title}</h2>
              <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-500">{g.description}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600">
                {G.read} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
