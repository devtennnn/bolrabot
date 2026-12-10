import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AngkorBackdrop } from "@/components/angkor-backdrop";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="relative grid min-h-screen place-items-center px-5 py-12">
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="absolute left-1/2 top-10 h-72 w-[600px] -translate-x-1/2 rounded-full bg-gradient-to-br from-brand-200/50 to-indigo-200/40 blur-3xl" />
      <AngkorBackdrop className="absolute inset-x-0 bottom-0" />
      <LocaleSwitcher className="absolute right-5 top-5" />
      <div className="relative w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center">
          <Logo />
        </Link>
        {children}
      </div>
    </div>
  );
}
