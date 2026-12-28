import shortenHex from "@exactly/common/shorten-hex";

import { formatAmount, type Tracked } from "./use-bridges";
import { ArrowLeftRight } from "../generated/icons/arrow-left-right";
import { ArrowUpRight } from "../generated/icons/arrow-up-right";

import type { Operation } from "./use-proposal-operation";
import type { TFunction } from "i18next";

export default function bridgeOperation(
  bridge: Tracked,
  {
    hidden,
    language,
    name,
    now,
    t,
  }: { hidden?: boolean; language: string; name: (id: number) => string; now: number; t: TFunction },
): Operation {
  const to = name(bridge.toChain);
  const amount = bridge.quoted ? "" : `${hidden ? "***" : formatAmount(bridge, language)} ${bridge.toToken.symbol}`;
  const recipient = bridge.receiver && shortenHex(bridge.receiver, 4, 4);
  const minutes = Math.max(1, Math.ceil((bridge.timestamp + (bridge.duration ?? 0) * 1000 - now) / 60_000));
  const { arrival, detail, state } = ((): { arrival: string; detail: string; state: Operation["state"] } => {
    switch (bridge.state) {
      case "failed":
        return { arrival: t("It didn't go through"), detail: t("It didn't go through"), state: "failed" };
      case "late":
      case "unconfirmed":
        return { arrival: t("Arrives on {{to}}", { to }), detail: t("It's taking longer than usual"), state: "late" };
      case "partial":
        return {
          arrival: t("Arrived as {{symbol}}", { symbol: bridge.toToken.symbol }),
          detail: t("Arrived as a different token"),
          state: "done",
        };
      case "pending":
        return {
          arrival: t("Arrives on {{to}}", { to }),
          detail: t("About {{count}} minutes left", { count: minutes }),
          state: "active",
        };
      case "refunded":
        return { arrival: t("Refunded to you"), detail: t("Refunded to you"), state: "failed" };
      case "refunding":
        return { arrival: t("Back in your account"), detail: t("Coming back to you"), state: "active" };
      case "unknown":
      case "waiting":
        return { arrival: t("Arrives on {{to}}", { to }), detail: t("Finishing"), state: "active" };
    }
  })();
  const moving = bridge.state === "pending";
  return {
    action:
      state === "failed"
        ? arrival
        : recipient
          ? t("Sending {{amount}}", { amount })
          : t("Moving {{amount}} to {{to}}", { amount, to }),
    amount,
    detail,
    icon: recipient ? ArrowUpRight : ArrowLeftRight,
    state,
    steps: [
      { state: "done", title: t("Confirmed with your passkey") },
      { state: moving ? "active" : "done", title: t("Left {{from}}", { from: name(bridge.fromChain) }) },
      {
        state:
          state === "failed"
            ? bridge.state === "refunded"
              ? "done"
              : "failed"
            : state === "done"
              ? "done"
              : moving
                ? "todo"
                : "active",
        title: arrival,
      },
    ],
    subject: recipient ?? to,
  };
}
