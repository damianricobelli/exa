import { describe, expect, it } from "vitest";

import statementBalance from "@exactly/common/statement-balance";

describe("statement balance", () => {
  it("shows the whole loan when it was paid before a new purchase", () => {
    const { due, loan } = statementBalance({ owed: 30.09, paid: 300.5, position: 30.09, purchases: 30.09 });

    expect(loan).toBeCloseTo(300.5);
    expect(due).toBe(30.09);
  });

  it("shows the whole loan when it is partly paid", () => {
    const { due, loan } = statementBalance({ owed: 230.59, paid: 100, position: 230.59, purchases: 30.09 });

    expect(loan).toBeCloseTo(300.5);
    expect(due).toBe(230.59);
  });

  it("keeps a paid loan with nothing due", () => {
    expect(statementBalance({ owed: 0, paid: 300.5, position: 0, purchases: 0 })).toStrictEqual({
      due: 0,
      loan: 300.5,
    });
  });

  it("has no loan when purchases explain the debt", () => {
    expect(statementBalance({ owed: 20.1, paid: 10, position: 20.1, purchases: 30.1 })).toStrictEqual({
      due: 20.1,
      loan: 0,
    });
  });

  it("includes the late fee in what is due", () => {
    const { due, loan } = statementBalance({ owed: 52, paid: 0, position: 50, purchases: 20 });

    expect(due).toBe(52);
    expect(loan).toBeCloseTo(30);
  });

  it("falls back to unpaid purchases without a debt", () => {
    expect(statementBalance({ owed: 0, paid: 10, position: 0, purchases: 30 })).toStrictEqual({ due: 20, loan: 0 });
  });
});
