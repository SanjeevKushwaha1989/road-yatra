import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/auth";
import { handle, HttpError } from "@/lib/http";
import { sessionResponse } from "@/lib/session";
import { assertUnderLimit, clientIp, recordHit } from "@/lib/rate-limit";

const WINDOW = 15 * 60_000;

const schema = z.object({
  login: z.string().trim().min(1, "Enter your email or mobile number"),
  password: z.string().min(1, "Enter your password"),
});

/** "98765 43210", "+91 98765 43210", "098765 43210" → "9876543210", so a typed mobile number always matches. */
function asPhone(login: string) {
  const digits = login.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.length === 10 ? digits : login;
}

export const POST = handle(async (req: Request) => {
  const { login, password } = schema.parse(await req.json());
  const phone = login.includes("@") ? login : asPhone(login);
  // Wrong passwords are counted per account and per network, so passwords can't be guessed at speed.
  const keys = [`login:${phone.toLowerCase()}`, `login-ip:${clientIp(req)}`];
  await assertUnderLimit(keys[0], 8, WINDOW, "Too many wrong attempts. Please wait 15 minutes, or log in with an OTP.");
  await assertUnderLimit(keys[1], 30, WINDOW, "Too many login attempts from this network. Please wait 15 minutes.");
  const user = await db.user.findFirst({ where: { OR: [{ email: login.toLowerCase() }, { phone }] } });
  if (user && !user.passwordHash) throw new HttpError(400, "This account has no password. Please log in with an OTP.");
  if (!user || !(await verifyPassword(password, user.passwordHash!))) {
    await recordHit(...keys);
    throw new HttpError(401, "Incorrect email/mobile or password.");
  }
  return sessionResponse(user);
});
