import "../mocks/sentry";

import { eq, like } from "drizzle-orm";
import { padHex, toBytes } from "viem";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import database, { credentials, transactions } from "../../database";
import { openDeposits, recordDeposit } from "../../utils/bridge-deposit";

const credentialId = "bridge-deposit-test";
const source = { sender_name: "ACME INC", trace_number: "111222333444555" };
const created_at = new Date().toISOString();
const received = {
  amount: "120.0",
  created_at,
  currency: "usd",
  deposit_id: "dep-1",
  id: "evt-1",
  source,
  type: "funds_received" as const,
};
const deposit = {
  type: "deposit",
  id: "dep-1",
  timestamp: created_at,
  amount: 120,
  currency: "USD",
  sender: "ACME INC",
};

describe("bridge deposits", { concurrent: false }, () => {
  beforeAll(async () => {
    await database.insert(credentials).values([
      {
        id: credentialId,
        publicKey: new Uint8Array(toBytes(padHex("0xde90517"))),
        account: padHex("0xde90517", { size: 20 }),
        factory: padHex("0xfac", { size: 20 }),
      },
    ]);
  });

  afterEach(async () => {
    await database.delete(transactions).where(eq(transactions.credentialId, credentialId));
  });

  it("replaces a scheduled deposit once it is received", async () => {
    await recordDeposit(database, credentialId, {
      ...received,
      deposit_id: undefined,
      id: "evt-0",
      source: { ...source, estimated_arrival_date: "2030-01-15" },
      type: "funds_scheduled",
    });
    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([
      {
        ...deposit,
        id: `bridge-trace:${credentialId}:111222333444555`,
        status: "scheduled",
        arrivesOn: "2030-01-15",
      },
    ]);

    await recordDeposit(database, credentialId, received);
    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([{ ...deposit, status: "received" }]);
  });

  it("does not bring back a scheduled deposit delivered late", async () => {
    await recordDeposit(database, credentialId, received);
    await recordDeposit(database, credentialId, { ...received, deposit_id: null, type: "funds_scheduled" });

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([{ ...deposit, status: "received" }]);
  });

  it.each(["payment_submitted", "payment_processed"] as const)("leaves out the deposit after %s", async (type) => {
    await recordDeposit(database, credentialId, received);
    await recordDeposit(database, credentialId, { deposit_id: "dep-1", id: "evt-2", currency: "usd", type });
    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([]);

    await recordDeposit(database, credentialId, received);
    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([]);
  });

  it("leaves out a deposit received after it was credited", async () => {
    await recordDeposit(database, credentialId, { deposit_id: "dep-1", id: "evt-2", type: "payment_processed" });
    await recordDeposit(database, credentialId, received);

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([]);
  });

  it.each([
    ["in_review", "review"],
    ["refund_in_flight", "returning"],
    ["refund", "returning"],
    ["refunded", "returned"],
    ["refund_failed", "failed"],
  ] as const)("keeps the deposit after %s", async (type, status) => {
    await recordDeposit(database, credentialId, received);
    await recordDeposit(database, credentialId, { ...received, id: "evt-2", type });

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([{ ...deposit, status }]);
  });

  it.each([
    [{ reason: "Risk Rejection", risk_rejection_reason: "Exceeds Transaction Limits" }, "transfer limit"],
    [{ reason: "Risk Rejection", risk_rejection_reason: "Exceeds Counterparty Limits" }, "sender limit"],
    [{ reason: "Wire Rejected: Unmatched" }, "unmatched"],
    [{ reason: "Transaction Review" }, undefined],
  ])("returns why %o was refunded", async (refund, reason) => {
    await recordDeposit(database, credentialId, { ...received, refund, type: "refunded" });

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([
      { ...deposit, status: "returned", ...(reason && { reason }) },
    ]);
  });

  it("keeps a refund without deposit id by its event", async () => {
    await recordDeposit(database, credentialId, {
      ...received,
      deposit_id: undefined,
      source: { originator_name: "ACME INC" },
      type: "refunded",
    });

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([
      { ...deposit, id: "evt-1", status: "returned" },
    ]);
  });

  it("ignores events it can't link", async () => {
    await recordDeposit(database, credentialId, { id: "evt-1", type: "funds_scheduled", currency: "usd" });

    await expect(
      database.query.transactions.findMany({ where: like(transactions.id, "evt-%") }),
    ).resolves.toStrictEqual([]);
  });

  it("leaves out pending deposits after a month", async () => {
    await recordDeposit(database, credentialId, {
      ...received,
      created_at: new Date(Date.now() - 31 * 86_400_000).toISOString(),
    });

    await expect(openDeposits(database, credentialId)).resolves.toStrictEqual([]);
  });
});
