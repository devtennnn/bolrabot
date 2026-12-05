import { LinkButton, Logo } from "@/components/ui";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="grid min-h-screen place-items-center px-5 text-center">
      <div>
        <Logo />
        <h1 className="mt-10 text-6xl font-bold tracking-tight text-slate-900">404</h1>
        <p className="mt-3 text-slate-500">{t.common.notFound}</p>
        <LinkButton href="/" className="mt-8">{t.common.goHome}</LinkButton>
      </div>
    </div>
  );
}
