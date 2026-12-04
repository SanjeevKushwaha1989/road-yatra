import { db } from "./db";
import { HttpError } from "./http";

/**
 * Sliding-window limits kept in the database, so they hold across serverless instances.
 * `assertUnderLimit` checks a key; `recordHit` counts one more attempt against it.
 */
export async function assertUnderLimit(key: string, max: number, windowMs: number, message: string) {
  const hits = await db.rateHit.count({ where: { key, createdAt: { gt: new Date(Date.now() - windowMs) } } });
  if (hits >= max) throw new HttpError(429, message);
}

export async function recordHit(...keys: string[]) {
  await db.rateHit.createMany({ data: keys.map((key) => ({ key })) });
  // Now and then, drop rows older than any window in use.
  if (Math.random() < 0.02) await db.rateHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600_000) } } });
}

/** The caller's IP (Vercel puts the client first in x-forwarded-for). */
export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for")?.split(",")[0] || req.headers.get("x-real-ip") || "unknown").trim();
