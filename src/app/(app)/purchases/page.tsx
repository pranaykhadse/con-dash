import Link from "next/link";
import { getCtx } from "@/lib/auth";
import { can } from "@/lib/perms";
import { Procurement } from "@/components/procurement";
import { PageHeader } from "@/components/ui";

export default async function Purchases() {
  const { profile } = await getCtx();
  return (
    <>
      <PageHeader title="Purchases" sub="Material request → approval → purchase order → delivery → stock">
        {can(profile.role, "requestMaterial") && <Link href="/purchases/requests/new" className="btn btn-primary">Request material</Link>}
        {can(profile.role, "createPO") && <Link href="/purchases/new" className="btn">New purchase order</Link>}
        {can(profile.role, "manageMasters") && <Link href="/inventory/masters" className="btn">Vendors &amp; materials</Link>}
      </PageHeader>
      <Procurement back="/purchases" />
    </>
  );
}
