import usd from "./usd";
export default function overcharge(usdAmount: number, { low, high }: { high: number; low: number }, language: string) {
  const format = (value: number) => usd(value, language, value < 10 ? 2 : 0);
  return {
    exact: low === high,
    low: format(usdAmount - usdAmount / (1 + low)),
    high: format(usdAmount - usdAmount / (1 + high)),
    price: usd(usdAmount / (1 + low), language),
  };
}
