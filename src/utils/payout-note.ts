import type { ActivityItem } from "./query-client";
import type { TFunction } from "i18next";

export default function payoutNote(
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
  return [
    offramp?.rejected === "third party refused"
      ? t("Sending to other people isn't available yet. Use an account in your name.")
      : offramp?.rejected === "over remittance limit"
        ? t("You reached your limit for sending to other people. Try a smaller amount.")
        : offramp?.rejected === "invalid destination"
          ? t("This account can't receive the transfer. Check the details or use another one.")
          : offramp?.rejected === "invalid order size"
            ? t("This amount is outside the allowed limits.")
            : t("The bank couldn't be paid."),
    offramp?.support
      ? t("Contact support to get your money back.")
      : refunded
        ? t("Your money is back in your account.")
        : t("Your money is coming back to your account."),
  ].join(" ");
}
