import { HardHat } from "lucide-react";
import { Flash } from "@/components/client";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-xl font-semibold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-amber-600"><HardHat size={20} /></span>Con Dash</div>
        <div>
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">Your whole project,<br />in one place.</h2>
          <p className="mt-4 max-w-md text-slate-300">From BOQ and daily site progress to material purchase and project costs. Less follow-up. Better control. Complete project visibility.</p>
        </div>
        <p className="text-sm text-slate-500">Construction &amp; Interior Project Management</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Flash />
          {children}
        </div>
      </div>
    </div>
  );
}
