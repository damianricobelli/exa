import { and, eq, inArray, sql } from "drizzle-orm";
import {
  finite,
  isoTimestamp,
  literal,
  minValue,
  nullish,
  number,
  object,
  optional,
  picklist,
  pipe,
  safeParse,
  string,
  toNumber,
  type InferOutput,
} from "valibot";

import { transactions } from "../database/schema";

import type * as schema from "../database/schema";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export const DepositDetails = {
  amount: nullish(string()),
  created_at: nullish(string()),
  refund: nullish(object({ reason: nullish(string()), risk_rejection_reason: nullish(string()) })),
  source: nullish(
    object({
      estimated_arrival_date: nullish(string()),
      originator_name: nullish(string()),
      sender_name: nullish(string()),
      trace_number: nullish(string()),
    }),
  ),
};

export async function recordDeposit(
  database: NodePgDatabase<typeof schema>,
  credentialId: string,
  event: Partial<{ [K in keyof typeof DepositDetails]: InferOutput<(typeof DepositDetails)[K]> }> & {
    currency?: string;
    deposit_id?: null | string;
    id: string;
    type: keyof typeof statuses;
  },
) {
  const status = statuses[event.type];
  const trace = event.source?.trace_number ? `bridge-trace:${credentialId}:${event.source.trace_number}` : undefined;
  const id = event.deposit_id ?? (event.type === "funds_scheduled" ? trace : status === "returned" && event.id);
  if (!id) return;
  const stage = stages.indexOf(status);
  const createdAt = safeParse(pipe(string(), isoTimestamp()), event.created_at);
  const amount = safeParse(Quantity, event.amount);
  const record = {
    type: "deposit",
    provider: "bridge",
    status,
    stage,
    ...(event.currency && { currency: event.currency.toUpperCase() }),
    ...(amount.success && { amount: amount.output }),
    ...optionally("sender", event.source?.sender_name ?? event.source?.originator_name),
    ...optionally("arrivesOn", event.source?.estimated_arrival_date),
    ...optionally(
      "reason",
      reasons.get(event.refund?.risk_rejection_reason ?? "") ?? reasons.get(event.refund?.reason ?? ""),
    ),
  };
  const moment = { createdAt: createdAt.success ? createdAt.output : new Date().toISOString() };
  const older = sql`${transactions.payload}->>'type' = 'deposit' AND (${transactions.payload}->>'stage')::int < ${stage}`;
  await database
    .insert(transactions)
    .values({ id, credentialId, hashes: [], payload: { ...record, ...moment } })
    .onConflictDoUpdate({
      target: transactions.id,
      set: { payload: sql`${transactions.payload} || ${JSON.stringify(record)}::jsonb` },
      setWhere: and(eq(transactions.credentialId, credentialId), older),
    });
  if (trace && trace !== id) {
    const settled = { type: "deposit", provider: "bridge", status: "settled", stage: stages.indexOf("settled") };
    await database
      .insert(transactions)
      .values({ id: trace, credentialId, hashes: [], payload: { ...settled, ...moment } })
      .onConflictDoUpdate({
        target: transactions.id,
        set: { payload: sql`${transactions.payload} || ${JSON.stringify(settled)}::jsonb` },
        setWhere: eq(transactions.credentialId, credentialId),
      });
  }
}

export async function openDeposits(database: NodePgDatabase<typeof schema>, credentialId: string) {
  const rows = await database.query.transactions.findMany({
    columns: { id: true, payload: true },
    where: and(
      eq(transactions.credentialId, credentialId),
      sql`${transactions.payload}->>'type' = 'deposit'`,
      inArray(sql`${transactions.payload}->>'status'`, [...open]),
    ),
  });
  const oldest = Date.now() - 30 * 86_400_000;
  return rows.flatMap(({ id, payload }) => {
    const deposit = safeParse(Deposit, payload);
    if (!deposit.success) return [];
    const { createdAt, ...details } = deposit.output;
    if (["received", "review", "scheduled"].includes(details.status) && Date.parse(createdAt) < oldest) return [];
    return [{ ...details, id, timestamp: createdAt }];
  });
}

export const DepositReason = picklist(["sender limit", "transfer limit", "unmatched"]);
const open = ["scheduled", "received", "review", "returning", "failed", "returned"] as const;
export const DepositStatus = picklist(open);

const stages = ["scheduled", "received", "review", "submitted", "returning", "failed", "returned", "settled"] as const;
const statuses = {
  funds_received: "received",
  funds_scheduled: "scheduled",
  in_review: "review",
  payment_processed: "settled",
  payment_submitted: "submitted",
  refund: "returning",
  refund_failed: "failed",
  refund_in_flight: "returning",
  refunded: "returned",
} as const satisfies Record<string, (typeof stages)[number]>;
const reasons = new Map([
  ["Exceeds Counterparty Limits", "sender limit"],
  ["Exceeds Transaction Limits", "transfer limit"],
  ["Wire Rejected: Unmatched", "unmatched"],
]);

const Quantity = pipe(string(), toNumber(), finite(), minValue(0));

const Deposit = object({
  type: literal("deposit"),
  status: DepositStatus,
  amount: pipe(number(), finite(), minValue(0)),
  currency: string(),
  sender: optional(string()),
  arrivesOn: optional(string()),
  reason: optional(DepositReason),
  createdAt: string(),
});

function optionally(key: "arrivesOn" | "reason" | "sender", value: null | string | undefined) {
  return value ? { [key]: value } : {};
}
