import { describe, expect, it, vi } from "vitest";
import { authBaseURL } from "@/lib/auth-url";
import { slugify, verificationStatus } from "@/lib/status";
import { contactSchema, submissionSchema } from "@/lib/validation";

describe("verificationStatus", () => {
  const now = new Date("2026-10-27T12:00:00Z");
  it("is unverified without a verification date", () => {
    expect(verificationStatus(null, now)).toBe("unverified");
  });
  it("is verified within ~6 months", () => {
    expect(verificationStatus("2026-06-01T00:00:00Z", now)).toBe("verified");
  });
  it("decays to needs_check after ~6 months", () => {
    expect(verificationStatus("2026-04-01T00:00:00Z", now)).toBe("needs_check");
  });
});

it("slugify handles accents, apostrophes and ampersands", () => {
  expect(slugify("Denny's")).toBe("dennys");
  expect(slugify("Bath & Body Works")).toBe("bath-and-body-works");
  expect(slugify("Café Crêpe")).toBe("cafe-crepe");
  expect(slugify("MILK (Queen St W)")).toBe("milk-queen-st-w");
});

describe("submissionSchema", () => {
  const offer = { title: "Free drink", window: "day", membershipRequired: true, officialUrl: "https://example.com/terms" };

  it("accepts an existing brand", () => {
    expect(submissionSchema.safeParse({ brandId: 3, offer }).success).toBe(true);
  });
  it("requires exactly one of brandId / newBrand", () => {
    expect(submissionSchema.safeParse({ offer }).success).toBe(false);
    expect(
      submissionSchema.safeParse({ brandId: 1, newBrand: { name: "X", kind: "online", category: "food" }, offer }).success,
    ).toBe(false);
  });
  it("rejects non-http official links", () => {
    expect(submissionSchema.safeParse({ brandId: 1, offer: { ...offer, officialUrl: "javascript:alert(1)" } }).success).toBe(false);
  });
  it("allows a missing official link and stores it as null", () => {
    for (const officialUrl of [undefined, ""]) {
      const res = submissionSchema.safeParse({ brandId: 1, offer: { ...offer, officialUrl } });
      expect(res.success && res.data.offer.officialUrl).toBe(null);
    }
  });
});

describe("authBaseURL", () => {
  const site = "https://toronto-birthday-offers.vercel.app";
  it("allows only the canonical host outside Vercel", () => {
    expect(authBaseURL({ BETTER_AUTH_URL: "http://localhost:3000" }, site)).toEqual({ allowedHosts: ["localhost:3000"], fallback: "http://localhost:3000" });
  });
  it("adds the deployment's own Vercel hosts on a preview", () => {
    const env = { VERCEL_URL: "tbo-abc123-team.vercel.app", VERCEL_BRANCH_URL: "tbo-git-feature-team.vercel.app" };
    expect(authBaseURL(env, site)).toEqual({
      allowedHosts: ["toronto-birthday-offers.vercel.app", "tbo-abc123-team.vercel.app", "tbo-git-feature-team.vercel.app"],
      fallback: site,
    });
  });
});

describe("log", () => {
  it("writes one JSON line with level, message and error details", async () => {
    const { log, errorFields } = await import("@/lib/log");
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    log("error", "boom", { action: "vote", ...errorFields(new Error("db down", { cause: "timeout" })) });
    const line = JSON.parse(String(spy.mock.calls[0]?.[0]));
    spy.mockRestore();
    expect(line).toMatchObject({ level: "error", msg: "boom", action: "vote", message: "db down", cause: "timeout" });
    expect(line.stack).toContain("db down");
  });

  it("keeps query params (user input) out of error logs", async () => {
    const { errorFields } = await import("@/lib/log");
    const out = JSON.stringify(errorFields(new Error("Failed query: insert into t\nparams: secret@example.com", { cause: "boom\nparams: secret@example.com" })));
    expect(out).not.toContain("secret@example.com");
  });
});

describe("contactSchema", () => {
  it("accepts an email and a message", () => {
    expect(contactSchema.safeParse({ email: "a@b.co", message: "Hello there" }).success).toBe(true);
  });
  it("rejects a bad email or a too-short / too-long message", () => {
    expect(contactSchema.safeParse({ email: "nope", message: "Hello there" }).success).toBe(false);
    expect(contactSchema.safeParse({ email: "a@b.co", message: "hi" }).success).toBe(false);
    expect(contactSchema.safeParse({ email: "a@b.co", message: "x".repeat(2001) }).success).toBe(false);
  });
});
