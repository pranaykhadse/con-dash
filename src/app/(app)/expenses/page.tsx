import { getCtx } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ExpenseForm, ExpenseList } from "@/components/expenses";

export default async function Expenses() {
  const { supabase } = await getCtx();
  const { data: projects } = await supabase.from("projects").select("id, name").eq("status", "active").order("name");
  return (
    <>
      <PageHeader title="Expenses" sub="Site and project expenses. Material purchases are tracked through purchase orders." />
      <div className="space-y-5">
        <ExpenseForm projects={projects ?? []} back="/expenses" />
        <ExpenseList back="/expenses" />
      </div>
    </>
  );
}
