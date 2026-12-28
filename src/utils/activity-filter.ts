import searchText from "./search-text";

import type { ActivityItem } from "./query-client";

export default function activityFilter(
  filter: Filter,
  search: string,
  recipient: (item: ActivityItem) => string | undefined,
) {
  const terms = searchText(search).split(/\s+/).filter(Boolean);
  return (item: ActivityItem) => {
    if (filter !== "all" && !types[filter].includes(item.type)) return false;
    if (terms.length === 0) return true;
    const text = textOf(item, recipient(item));
    return terms.every((term) => text.includes(term));
  };
}

export type Filter = "all" | "conversions" | "payments" | "purchases" | "received" | "sent";

const types: Record<Exclude<Filter, "all">, readonly ActivityItem["type"][]> = {
  conversions: ["convert"],
  payments: ["pay", "repay"],
  purchases: ["card", "panda"],
  received: ["deposit", "received"],
  sent: ["sent"],
};

function textOf(item: ActivityItem, recipient = "") {
  return searchText(
    recipient,
    ...("merchant" in item && item.merchant
      ? Object.values(item.merchant).filter((value) => typeof value === "string")
      : []),
    ...(item.type === "convert" ? [item.from.symbol, item.to.symbol] : []),
    item.type === "deposit" ? item.sender : "",
    "currency" in item ? item.currency : "",
    "usdAmount" in item ? String(item.usdAmount) : "",
    "amount" in item ? String(item.amount) : "",
  );
}
