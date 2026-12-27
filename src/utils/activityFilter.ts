import type { ActivityItem } from "./queryClient";

export default function activityFilter(filter: Filter, search: string) {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (item: ActivityItem) =>
    (filter === "all" || types[filter].includes(item.type)) && terms.every((term) => textOf(item).includes(term));
}

export type Filter = "all" | "payments" | "purchases" | "received" | "sent";

const types: Record<Exclude<Filter, "all">, readonly ActivityItem["type"][]> = {
  payments: ["pay", "repay"],
  purchases: ["card", "panda"],
  received: ["received"],
  sent: ["sent"],
};

function textOf(item: ActivityItem) {
  return [
    "merchant" in item && item.merchant
      ? Object.values(item.merchant).filter((value) => typeof value === "string")
      : [],
    "currency" in item ? item.currency : "",
    "usdAmount" in item ? item.usdAmount : "",
    "amount" in item ? item.amount : "",
  ]
    .flat()
    .join(" ")
    .toLowerCase();
}
