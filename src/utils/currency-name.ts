export default function currencyName(currency: string, language: string) {
  const name = (2)
    .toLocaleString(language, { style: "currency", currency, currencyDisplay: "name", maximumFractionDigits: 0 })
    .replaceAll(/[\d.,]/g, "")
    .trim();
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}
