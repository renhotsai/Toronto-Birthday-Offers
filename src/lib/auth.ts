import "server-only";
import { betterAuth } from "better-auth";
import { eq } from "drizzle-orm";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins/magic-link";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { staffRoleFor } from "./staff";
import { authBaseURL } from "./auth-url";
import { sendEmail } from "./email";
import { SITE } from "./site";

// Comma-separated emails that become admins when they first sign in. Everyone else needs an invite (see staffRoleFor).
const adminEmails = new Set(
  (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean),
);

// Without a key the magic link is only logged: allow that in dev/preview, refuse it in production (#3).
export const emailEnabled =
  Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview";
export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  baseURL: authBaseURL(process.env, SITE.url),
  database: drizzleAdapter(db, { provider: "pg", schema: { user, session, account, verification } }),
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "user", input: false },
    },
  },
  socialProviders: googleEnabled
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
    : {},
  databaseHooks: {
    user: {
      create: {
        // Staff only: no invite, no account.
        before: async (data) => {
          const role = await staffRoleFor(db, data.email, adminEmails);
          return role ? { data: { ...data, role } } : false;
        },
      },
    },
    session: {
      create: {
        // Also shuts out accounts from before sign-in became staff-only.
        before: async (s) => {
          const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, s.userId));
          if (!u || u.role === "user") return false;
        },
      },
    },
  },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        if (!emailEnabled) throw new Error("email sign-in is disabled");
        if (!(await staffRoleFor(db, email, adminEmails))) return; // silent, so the form doesn't reveal who is staff
        await sendEmail({
          to: email,
          subject: `${SITE.emoji} ${SITE.name.en} sign-in link / 登入連結`,
          text: `Sign in / 登入：${url}\n\nThis link expires in 5 minutes. 連結 5 分鐘內有效。`,
          html: `<p><a href="${url}">Sign in to ${SITE.name.en} / 登入${SITE.name.zh}</a></p><p>This link expires in 5 minutes. 連結 5 分鐘內有效。</p>`,
        });
      },
    }),
    nextCookies(), // must stay last
  ],
});

export type SessionUser = typeof auth.$Infer.Session.user;
