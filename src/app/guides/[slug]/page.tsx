import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { LinkButton } from "@/components/ui";
import { getGuide, GUIDES } from "@/content/guides";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";
import { config } from "@/lib/config";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = getGuide((await params).slug);
  if (!g) return {};
  const url = `/guides/${g.slug}`;
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: url },
    openGraph: { type: "article", siteName: "KHGRAM", locale: "km_KH", title: g.title, description: g.description, url, modifiedTime: g.updated, images: [{ url: "/opengraph-image.jpg", width: 1200, height: 630, alt: "KHGRAM" }] },
    twitter: { card: "summary_large_image", title: g.title, description: g.description, images: ["/opengraph-image.jpg"] },
  };
}

export default async function GuidePage({ params }: Props) {
  const g = getGuide((await params).slug);
  if (!g) notFound();
  const { t, locale } = await getT();
  const G = t.guides;
  const base = config.appUrl();
  const url = `${base}/guides/${g.slug}`;
  const date = new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-US", { dateStyle: "long", timeZone: "Asia/Phnom_Penh" }).format(new Date(g.updated));
  const others = GUIDES.filter((o) => o.slug !== g.slug);

  return (
    <div className="min-h-screen bg-white">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: g.title,
              description: g.description,
              inLanguage: "km",
              dateModified: g.updated,
              mainEntityOfPage: url,
              image: `${base}/opengraph-image.jpg`,
              author: { "@type": "Organization", name: "KHGRAM", url: base },
              publisher: { "@type": "Organization", name: "KHGRAM", url: base, logo: { "@type": "ImageObject", url: `${base}/brand/khgram-icon.png` } },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "KHGRAM", item: base },
                { "@type": "ListItem", position: 2, name: G.title, item: `${base}/guides` },
                { "@type": "ListItem", position: 3, name: g.title, item: url },
              ],
            },
            ...(g.faq?.length
              ? [{ "@type": "FAQPage", mainEntity: g.faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }]
              : []),
          ],
        }}
      />
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <Link href="/guides" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
          <ArrowLeft className="size-4" /> {G.all}
        </Link>

        <article lang="km" className="mt-6">
          <span className="text-4xl">{g.emoji}</span>
          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl sm:leading-tight">{g.title}</h1>
          <p className="mt-3 text-sm text-slate-400">{f(G.updated, { date })}</p>
          <p className="mt-6 text-lg leading-relaxed text-slate-600">{g.description}</p>

          {g.body.map((b, i) => (
            <section key={i} className="mt-10">
              {b.h && <h2 className="mb-4 text-xl font-bold text-slate-900 sm:text-2xl">{b.h}</h2>}
              {b.p?.map((p, j) => (
                <p key={j} className="mt-4 leading-loose text-slate-700 first:mt-0">{p}</p>
              ))}
              {b.steps && (
                <ol className="space-y-3">
                  {b.steps.map((s, j) => (
                    <li key={j} className="flex gap-3 leading-loose text-slate-700">
                      <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">{j + 1}</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ol>
              )}
              {b.tip && (
                <div className="mt-5 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
                  <Lightbulb className="mt-0.5 size-5 shrink-0 text-amber-500" />
                  <p>
                    <strong>{G.tip}៖ </strong>
                    {b.tip}
                  </p>
                </div>
              )}
            </section>
          ))}

          {g.faq && g.faq.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 text-xl font-bold text-slate-900 sm:text-2xl">{G.faqTitle}</h2>
              <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200">
                {g.faq.map(({ q, a }) => (
                  <div key={q} className="px-5 py-4">
                    <h3 className="font-medium text-slate-900">{q}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </article>

        <div className="mt-14 rounded-3xl bg-slate-900 px-6 py-10 text-center">
          <h2 className="text-2xl font-bold text-white">{G.ctaTitle}</h2>
          <p className="mx-auto mt-2 max-w-md text-slate-300">{G.ctaText}</p>
          <LinkButton href="/signup" size="lg" className="mt-6">
            {t.common.startFree} <ArrowRight className="size-4" />
          </LinkButton>
        </div>

        <section className="mt-14">
          <h2 className="text-lg font-bold text-slate-900">{G.more}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {others.map((o) => (
              <Link key={o.slug} href={`/guides/${o.slug}`} lang="km" className="rounded-2xl border border-slate-200 p-4 text-sm font-medium leading-snug text-slate-800 hover:border-brand-200 hover:text-brand-700">
                <span className="mb-2 block text-2xl">{o.emoji}</span>
                {o.title}
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
