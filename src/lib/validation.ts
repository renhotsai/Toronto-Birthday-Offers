import { z } from "zod";
import { BRAND_KINDS, CATEGORIES, WINDOWS } from "@/db/schema";

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((u) => /^https?:\/\//i.test(u), "Must be an http(s) link");

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));

export const newBrandSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(BRAND_KINDS),
  category: z.enum(CATEGORIES),
  website: httpUrl.optional().or(z.literal("").transform(() => undefined)),
});

export const offerInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  titleZh: optionalText(120),
  details: z.string().trim().max(1000).default(""),
  detailsZh: optionalText(1000),
  window: z.enum(WINDOWS),
  windowNote: optionalText(120),
  membershipRequired: z.coerce.boolean(),
  // Optional: small local shops often have no page; such offers just stay "unverified" until a moderator checks.
  officialUrl: z.union([httpUrl, z.literal("")]).optional().transform((v) => v || null),
});

export const submissionSchema = z
  .object({
    brandId: z.coerce.number().int().positive().optional(),
    newBrand: newBrandSchema.optional(),
    offer: offerInputSchema,
  })
  .refine((s) => !!s.brandId !== !!s.newBrand, { message: "Choose an existing brand or create a new one" });

export const inviteSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254), role: z.enum(["moderator", "admin"]) });

// `website` is a honeypot: hidden from people, so only bots fill it.
export const contactSchema = z.object({
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(5).max(2000),
  website: z.string().max(200).optional(),
});

export const reportSchema = z.object({ offerId: z.coerce.number().int().positive() });

export type Submission = z.infer<typeof submissionSchema>;
export type OfferInput = z.infer<typeof offerInputSchema>;
