import { z } from "zod";
import { handle, ok } from "@/lib/http";
import { assertCanPay } from "@/lib/pay-auth";
import { submitUpiPayment } from "@/lib/upi";

const schema = z.object({
  payToken: z.string().optional(),
  plan: z.enum(["FULL", "ADVANCE", "BALANCE"]),
  utr: z.string().trim().min(1, "Enter the UTR number").max(40),
});

// POST /api/bookings/:id/upi { payToken?, plan, utr } -> reports a UPI payment for the office to verify
export const POST = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const body = schema.parse(await req.json().catch(() => ({})));
  await assertCanPay(req, id, body.payToken);
  const p = await submitUpiPayment(id, { plan: body.plan, utr: body.utr });
  return ok({ status: p.status, amount: p.amount });
});
