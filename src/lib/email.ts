import "server-only";
import { log } from "./log";

// Sends through Resend when RESEND_API_KEY is set; otherwise logs the email (local development).
export async function sendEmail({ to, subject, html, text, replyTo }: { to: string; subject: string; html: string; text: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email] to=${to} subject=${subject}\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "onboarding@resend.dev", to, subject, html, text, ...(replyTo && { reply_to: replyTo }) }),
  });
  if (!res.ok) {
    log("error", "email send failed", { status: res.status }); // no recipient or body: personal data
    throw new Error(`Email send failed: ${res.status} ${await res.text()}`);
  }
}
