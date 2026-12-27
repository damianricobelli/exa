export default function groupDigits(digits: string, language: string) {
  const separator = (1111).toLocaleString(language, { useGrouping: "always" } as object).replaceAll(/\d/g, "");
  return (digits.replace(/^0+(?=\d)/, "") || "0").replaceAll(/\B(?=(?:\d{3})+$)/g, separator);
}
