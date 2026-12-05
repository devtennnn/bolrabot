import { LinkButton, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-5 text-center">
      <div>
        <Logo />
        <h1 className="mt-10 text-6xl font-bold tracking-tight text-slate-900">404</h1>
        <p className="mt-3 text-slate-500">This page does not exist.</p>
        <LinkButton href="/" className="mt-8">Go home</LinkButton>
      </div>
    </div>
  );
}
