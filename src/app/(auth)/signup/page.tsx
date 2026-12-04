import Link from "next/link";
import { signup } from "@/app/actions/auth";
import { SubmitButton } from "@/components/client";

export default function SignupPage() {
  return (
    <form action={signup} className="space-y-4">
      <div>
        <h1 className="h-page">Create your workspace</h1>
        <p className="mt-1 text-sm text-slate-500">You get a sample project so you can look around straight away.</p>
      </div>
      <div><label className="label" htmlFor="org_name">Company name</label><input id="org_name" name="org_name" required className="input" placeholder="e.g. Apex Interiors" /></div>
      <div><label className="label" htmlFor="full_name">Your name</label><input id="full_name" name="full_name" required className="input" /></div>
      <div><label className="label" htmlFor="email">Work email</label><input id="email" name="email" type="email" required className="input" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} required className="input" /></div>
      <SubmitButton pendingText="Creating workspace…">Create workspace</SubmitButton>
      <p className="text-center text-sm text-slate-500">Already have an account? <Link href="/login" className="font-medium text-amber-700">Sign in</Link></p>
    </form>
  );
}
