import type { Metadata } from "next";
import { getAdminUsers } from "@/lib/admin-queries";
import { UsersManager } from "@/components/admin/users-manager";

export const metadata: Metadata = { title: "Users — Admin" };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const users = await getAdminUsers();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
        <p className="text-sm text-muted-foreground">{users.length} registered accounts.</p>
      </div>
      <UsersManager users={users} />
    </div>
  );
}
