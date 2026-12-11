import type { Metadata } from "next";
import { Clock } from "lucide-react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { TelegramOption } from "@/components/telegram-option";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.signIn };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getT();
  const expired = (await searchParams).expired === "1";
  const A = t.auth;
  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-semibold tracking-tight">{A.loginTitle}</h1>
      <p className="mb-6 text-center text-sm text-slate-500">{A.loginSubtitle}</p>
      {expired && (
        <p role="status" data-testid="session-expired" className="mb-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          <Clock className="mt-0.5 size-4 shrink-0" />
          {A.expired}
        </p>
      )}
      <TelegramOption />
      <AuthForm
        action={signIn}
        submit={A.signIn}
        fields={[
          { name: "email", label: A.email, type: "email", placeholder: "you@example.com", autoComplete: "email" },
          { name: "password", label: A.password, type: "password", autoComplete: "current-password" },
        ]}
      />
      <p className="mt-6 text-center text-sm text-slate-500">
        {A.newHere} <Link href="/signup" className="font-medium text-brand-600 hover:underline">{A.createLink}</Link>
      </p>
    </>
  );
}
