export default function formatDate(timestamp: number | string, language: string, options: Intl.DateTimeFormatOptions) {
  return new Date(timestamp).toLocaleString(language, options);
}
