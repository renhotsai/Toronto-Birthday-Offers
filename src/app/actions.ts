"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { userRole } from "@/db/schema";
import { errorFields, log } from "@/lib/log";
import * as m from "@/lib/mutations";
import { AuthError, getCurrentUser, requireUser } from "@/lib/session";
import { sendEmail } from "@/lib/email";
import { contactSchema, inviteSchema, offerInputSchema, reportSchema, submissionSchema } from "@/lib/validation";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: "unauthorized" | "forbidden" | "not_found" | "invalid" | "generic";
      issues?: string[];
    };

async function run<T>(action: string, fn: () => Promise<T>, { revalidate = true } = {}): Promise<ActionResult<T>> {
  const start = Date.now();
  const done = (result: ActionResult<T>, err?: unknown) => {
    const ms = Date.now() - start;
    if (result.ok) log("info", "action ok", { action, ms });
    else if (result.error === "generic") log("error", "action failed", { action, ms, ...errorFields(err) });
    else log("warn", "action rejected", { action, ms, code: result.error });
    return result;
  };
  try {
    const data = await fn();
    if (revalidate) revalidatePath("/[lang]", "layout");
    return done({ ok: true, data });
  } catch (err) {
    if (err instanceof AuthError) return done({ ok: false, error: err.code }, err);
    if (err instanceof m.MutationError) return done({ ok: false, error: err.code }, err);
    if (err instanceof z.ZodError) return done({ ok: false, error: "invalid", issues: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, err);
    return done({ ok: false, error: "generic" }, err);
  }
}

const id = z.coerce.number().int().positive();

export async function submitOffer(input: unknown) {
  return run("submitOffer", async () => m.createSubmission(db, await getCurrentUser(), submissionSchema.parse(input)));
}

export async function reportExpired(input: unknown) {
  return run("reportExpired", async () => m.reportExpired(db, reportSchema.parse(input).offerId));
}

export async function sendContact(input: unknown) {
  return run("sendContact", async () => {
    const { email, message, website } = contactSchema.parse(input);
    const to = process.env.CONTACT_EMAIL;
    if (!to) throw new Error("contact form is disabled");
    // sendEmail only logs without a key; in production that would drop the message while telling the visitor it was sent.
    if (process.env.NODE_ENV === "production" && !process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
    if (website) return; // honeypot: pretend it worked
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    await sendEmail({
      to,
      replyTo: email,
      subject: `Contact: ${message.replace(/\s+/g, " ").slice(0, 60)}`,
      text: `From: ${email}\n\n${message}`,
      html: `<p>From: ${esc(email)}</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
    });
  }, { revalidate: false });
}

// ---------- Moderators ----------

export async function verifyOffer(offerId: unknown) {
  return run("verifyOffer", async () => m.verifyOffer(db, await requireUser("moderator"), id.parse(offerId)));
}

export async function updateOffer(offerId: unknown, input: unknown) {
  return run("updateOffer", async () => m.updateOffer(db, await requireUser("moderator"), id.parse(offerId), offerInputSchema.parse(input)));
}

export async function hideOffer(offerId: unknown) {
  return run("hideOffer", async () => m.hideOffer(db, await requireUser("moderator"), id.parse(offerId)));
}

export async function mergeOffer(offerId: unknown, intoId: unknown) {
  return run("mergeOffer", async () => m.mergeOffer(db, await requireUser("moderator"), id.parse(offerId), id.parse(intoId)));
}

// ---------- Admins ----------

export async function setUserRole(userId: unknown, role: unknown) {
  return run("setUserRole", async () => {
    await m.setUserRole(db, await requireUser("admin"), z.string().min(1).parse(userId), z.enum(userRole.enumValues).parse(role));
  });
}

export async function inviteStaff(input: unknown) {
  return run("inviteStaff", async () => {
    const { email, role } = inviteSchema.parse(input);
    await m.inviteStaff(db, await requireUser("admin"), email, role);
  });
}
