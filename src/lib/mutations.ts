import { and, eq, ne } from "drizzle-orm";
import type { Db } from "@/db";
import { one } from "@/db/rows";
import { brands, offers, staffInvites, user, type Role } from "@/db/schema";
import { slugify } from "./status";
import type { OfferInput, Submission } from "./validation";

export class MutationError extends Error {
  constructor(public code: "not_found" | "invalid") {
    super(code);
  }
}

type Actor = { id: string; role: Role };

async function uniqueSlug(db: Db, name: string) {
  const base = slugify(name) || "brand";
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const [hit] = await db.select({ id: brands.id }).from(brands).where(eq(brands.slug, slug));
    if (!hit) return slug;
  }
}

// Anyone can submit (actor is null when signed out); it goes live right away as "unverified".
export async function createSubmission(db: Db, actor: Actor | null, input: Submission) {
  return db.transaction(async (tx) => {
    let brandId = input.brandId;
    let brandSlug: string;
    if (input.newBrand) {
      const b = input.newBrand;
      const created = one(
        await tx
          .insert(brands)
          .values({
            slug: await uniqueSlug(tx as unknown as Db, b.name),
            name: b.name,
            kind: b.kind,
            category: b.category,
            website: b.website ?? null,
            createdBy: actor?.id ?? null,
          })
          .returning(),
      );
      brandId = created.id;
      brandSlug = created.slug;
    } else {
      const [existing] = await tx.select({ slug: brands.slug }).from(brands).where(eq(brands.id, brandId!));
      if (!existing) throw new MutationError("not_found");
      brandSlug = existing.slug;
    }
    const offer = one(await tx.insert(offers).values({ ...input.offer, brandId: brandId!, createdBy: actor?.id ?? null }).returning());
    return { offerId: offer.id, brandSlug };
  });
}

// Anonymous: the offer stays visible but is marked "needs verification" until a moderator re-verifies or hides it.
export async function reportExpired(db: Db, offerId: number, now = new Date()) {
  const res = await db.update(offers).set({ reportedAt: now }).where(and(eq(offers.id, offerId), eq(offers.state, "active"))).returning({ id: offers.id });
  if (!res.length) throw new MutationError("not_found");
}

// ---------- Moderator actions ----------

export async function verifyOffer(db: Db, actor: Actor, offerId: number, now = new Date()) {
  const res = await db.update(offers).set({ verifiedAt: now, verifiedBy: actor.id, reportedAt: null, updatedAt: now }).where(eq(offers.id, offerId)).returning({ id: offers.id });
  if (!res.length) throw new MutationError("not_found");
}

// Moderators fix wording / the official link while verifying.
export async function updateOffer(db: Db, _actor: Actor, offerId: number, input: OfferInput) {
  const res = await db.update(offers).set({ ...input, updatedAt: new Date() }).where(eq(offers.id, offerId)).returning({ id: offers.id });
  if (!res.length) throw new MutationError("not_found");
}

export async function hideOffer(db: Db, _actor: Actor, offerId: number) {
  const res = await db.update(offers).set({ state: "hidden", updatedAt: new Date() }).where(eq(offers.id, offerId)).returning({ id: offers.id });
  if (!res.length) throw new MutationError("not_found");
}

// Duplicate handling: hide the duplicate and point it at the surviving offer.
export async function mergeOffer(db: Db, _actor: Actor, offerId: number, intoId: number) {
  if (offerId === intoId) throw new MutationError("invalid");
  await db.transaction(async (tx) => {
    const [target] = await tx.select({ id: offers.id }).from(offers).where(and(eq(offers.id, intoId), eq(offers.state, "active")));
    if (!target) throw new MutationError("not_found");
    const res = await tx
      .update(offers)
      .set({ state: "merged", mergedIntoId: intoId, updatedAt: new Date() })
      .where(eq(offers.id, offerId))
      .returning({ id: offers.id });
    if (!res.length) throw new MutationError("not_found");
  });
}

// ---------- Admin actions ----------

export async function setUserRole(db: Db, actor: Actor, userId: string, role: Role) {
  if (userId === actor.id) throw new MutationError("invalid"); // admins can't lock themselves out
  const res = await db.update(user).set({ role, updatedAt: new Date() }).where(and(eq(user.id, userId), ne(user.role, role))).returning({ id: user.id });
  return res.length > 0;
}

// Invite by email: an existing account gets the role now, anyone else gets it when they first sign in.
export async function inviteStaff(db: Db, actor: Actor, email: string, role: Exclude<Role, "user">) {
  const updated = await db.update(user).set({ role, updatedAt: new Date() }).where(and(eq(user.email, email), ne(user.id, actor.id))).returning({ id: user.id });
  if (updated.length) return;
  await db.insert(staffInvites).values({ email, role, invitedBy: actor.id }).onConflictDoUpdate({ target: staffInvites.email, set: { role } });
}
