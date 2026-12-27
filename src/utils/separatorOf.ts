export default function separatorOf(language: string) {
  return (0.5).toLocaleString(language).charAt(1);
}
