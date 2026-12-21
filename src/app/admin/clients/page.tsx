import type { Metadata } from "next";
import { getAdminClients } from "@/lib/admin-queries";
import { ClientsManager } from "@/components/admin/clients-manager";

export const metadata: Metadata = { title: "Clients — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminClientsPage() {
  const clients = await getAdminClients();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
        <p className="text-sm text-muted-foreground">
          {clients.length} client profiles across all agencies.
        </p>
      </div>
      <ClientsManager clients={clients as never} />
    </div>
  );
}
