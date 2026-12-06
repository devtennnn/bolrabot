import type { Metadata } from "next";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { TelegramOption } from "@/components/telegram-option";
import { f } from "@/i18n";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t.meta.signUp };
}

export default async function SignupPage() {
  const { t } = await getT();
  const A = t.auth;
  const trial = Number(process.env.TRIAL_DAYS ?? 3);
  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-semibold tracking-tight">{A.signupTitle}</h1>
      <p className="mb-6 text-center text-sm text-slate-500">{trial > 0 ? f(A.signupTrial, { n: trial }) : A.signupNoTrial}</p>
      <TelegramOption />
      <AuthForm
        action={signUp}
        submit={A.createAccount}
        fields={[
          { name: "name", label: A.name, placeholder: A.namePlaceholder, autoComplete: "name" },
          { name: "email", label: A.email, type: "email", placeholder: "you@example.com", autoComplete: "email" },
          { name: "password", label: A.password, type: "password", placeholder: A.passwordPlaceholder, autoComplete: "new-password" },
        ]}
      />
      <p className="mt-6 text-center text-sm text-slate-500">
        {A.haveAccount} <Link href="/login" className="font-medium text-brand-600 hover:underline">{A.signInLink}</Link>
      </p>
    </>
  );
}
