import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  const trial = Number(process.env.TRIAL_DAYS ?? 3);
  return (
    <>
      <h1 className="mb-1 text-center text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-6 text-center text-sm text-slate-500">
        {trial > 0 ? `Free for ${trial} days. No card needed.` : "Build your first bot in minutes."}
      </p>
      <AuthForm
        action={signUp}
        submit="Create account"
        fields={[
          { name: "name", label: "Your name", placeholder: "Dara", autoComplete: "name" },
          { name: "email", label: "Email", type: "email", placeholder: "you@example.com", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", placeholder: "At least 8 characters", autoComplete: "new-password" },
        ]}
      />
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link href="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
