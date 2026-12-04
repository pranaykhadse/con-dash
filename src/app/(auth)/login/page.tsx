import Link from "next/link";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/client";

export default function LoginPage() {
  return (
    <form action={login} className="space-y-4">
      <div>
        <h1 className="h-page">Sign in</h1>
        <p className="mt-1 text-sm text-slate-500">Welcome back to Con Dash.</p>
      </div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
      <p className="text-center text-sm text-slate-500">New company? <Link href="/signup" className="font-medium text-amber-700">Create a free workspace</Link></p>
    </form>
  );
}
