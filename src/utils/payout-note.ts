import type { ActivityItem } from "./query-client";
import type { TFunction } from "i18next";

export default function payoutNote(
  t: TFunction,
  item: Extract<ActivityItem, { type: "sent" }>,
  activity?: ActivityItem[],
) {
  return [
    item.offramp?.rejected === "third party refused"
      ? t("Sending to other people isn't available yet. Use an account in your name.")
      : item.offramp?.rejected === "over remittance limit"
        ? t("You reached your limit for sending to other people. Try a smaller amount.")
        : item.offramp?.rejected === "invalid destination"
          ? t("This account can't receive the transfer. Check the details or use another one.")
          : item.offramp?.rejected === "invalid order size"
            ? t("This amount is outside the allowed limits.")
            : t("The bank couldn't be paid."),
    payoutMoney(t, item, activity),
  ].join(" ");
}

export function payoutMoney(
  t: TFunction,
  { amount, offramp, timestamp }: Extract<ActivityItem, { type: "sent" }>,
  activity: ActivityItem[] = [],
) {
  const refunded = activity.some(
    (item) =>
      item.type === "received" &&
      item.currency === "USDC" &&
      Math.abs(item.amount - amount) < 0.01 &&
      item.timestamp > timestamp,
  );
  return offramp?.support
    ? t("Contact support to get your money back.")
    : refunded
      ? t("Your money is back in your account.")
      : t("Your money is coming back to your account.");
}
