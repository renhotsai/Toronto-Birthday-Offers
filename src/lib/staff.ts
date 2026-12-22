import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { staffInvites, user, type Role } from "@/db/schema";

/** The role this email may sign in with, or null if it isn't staff. An existing account's role wins over the env list and invites. */
export async function staffRoleFor(db: Db, email: string, adminEmails: ReadonlySet<string>): Promise<Role | null> {
  const e = email.trim().toLowerCase();
  const [existing] = await db.select({ role: user.role }).from(user).where(eq(user.email, e));
  if (existing) return existing.role === "user" ? null : existing.role;
  if (adminEmails.has(e)) return "admin";
  const [invite] = await db.select({ role: staffInvites.role }).from(staffInvites).where(eq(staffInvites.email, e));
  return invite?.role ?? null;
}
