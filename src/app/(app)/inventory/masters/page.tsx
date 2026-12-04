import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { createMaterial, createVendor } from "@/app/actions/procurement";
import { inr } from "@/lib/format";
import { Card, PageHeader, Table } from "@/components/ui";

export default async function Masters() {
  const { supabase, profile } = await getCtx();
  const [{ data: vendors }, { data: mats }] = await Promise.all([
    supabase.from("vendors").select("*").order("name"),
    supabase.from("materials").select("*").order("name"),
  ]);
  const edit = can(profile.role, "manageMasters");
  return (
    <>
      <PageHeader title="Vendors & materials" sub="Masters used by material requests and purchase orders." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Vendors (${vendors?.length ?? 0})`}>
          {edit && (
            <form action={createVendor} className="mb-4 grid grid-cols-2 gap-2">
              <input type="hidden" name="back" value="/inventory/masters" />
              <input name="name" required placeholder="Vendor name *" className="input col-span-2" />
              <input name="category" placeholder="Category" className="input" /><input name="contact_person" placeholder="Contact person" className="input" />
              <input name="phone" placeholder="Phone" className="input" /><input name="email" type="email" placeholder="Email" className="input" />
              <button className="btn btn-primary col-span-2">Add vendor</button>
            </form>
          )}
          <Table head={["Vendor", "Category", "Contact"]}>
            {(vendors ?? []).map((v) => <tr key={v.id}><td className="td font-medium">{v.name}</td><td className="td">{v.category}</td><td className="td text-slate-500">{v.contact_person} {v.phone}</td></tr>)}
          </Table>
        </Card>
        <Card title={`Materials (${mats?.length ?? 0})`}>
          {edit && (
            <form action={createMaterial} className="mb-4 grid grid-cols-3 gap-2">
              <input type="hidden" name="back" value="/inventory/masters" />
              <input name="name" required placeholder="Material name *" className="input col-span-3" />
              <input name="category" placeholder="Category" className="input" /><input name="unit" placeholder="Unit (Bag, Sqft…)" className="input" />
              <input name="std_rate" type="number" step="any" min="0" placeholder="Std rate ₹" className="input" />
              <button className="btn btn-primary col-span-3">Add material</button>
            </form>
          )}
          <Table head={["Material", "Unit", "Std rate"]}>
            {(mats ?? []).map((x) => <tr key={x.id}><td className="td font-medium">{x.name}<span className="ml-2 text-xs text-slate-400">{x.category}</span></td><td className="td">{x.unit}</td><td className="td">{inr(x.std_rate)}</td></tr>)}
          </Table>
        </Card>
      </div>
    </>
  );
}
