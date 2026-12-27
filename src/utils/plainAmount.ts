import { formatUnits } from "viem";

export default function plainAmount(value: bigint, decimals: number, digits: number) {
  const [whole = "0", part = ""] = formatUnits(value, decimals).split(".");
  const fraction = part.slice(0, digits).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}
