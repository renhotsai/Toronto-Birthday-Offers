import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InviteForm, RoleSelect } from "@/components/admin/AdminControls";
import { db } from "@/db";
import { getDictionary, hasLocale } from "@/i18n";
import { listPendingInvites, listUsers } from "@/lib/data";
import { requireAdminPage } from "@/lib/session";

export default async function UsersPage({ params }: PageProps<"/[lang]/admin/users">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await connection();
  const me = await requireAdminPage(lang, "users");
  const t = getDictionary(lang).admin;
  const [users, invites] = await Promise.all([listUsers(db), listPendingInvites(db)]);
  return (
    <div className="flex flex-col gap-4">
      <InviteForm lang={lang} />
      {invites.length > 0 && (
        <ul className="divide-y divide-border rounded-3xl border border-border bg-surface">
          {invites.map((i) => (
            <li key={i.email} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
              <span className="mr-auto">{i.email} <span className="text-muted">{t.pendingInvite}</span></span>
              <span className="chip">{i.role}</span>
            </li>
          ))}
        </ul>
      )}
      <ul className="divide-y divide-border rounded-3xl border border-border bg-surface">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
            <span className="mr-auto">{u.name} <span className="text-muted">{u.email}</span></span>
            <RoleSelect userId={u.id} role={u.role} disabled={u.id === me.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
