export default function payoutDue(timestamp: string, rail?: string) {
  const arrival = weekdays(new Date(timestamp), rail === "wire" ? 1 : 2);
  const limit = rail === "sepa" ? weekdays(arrival, 1) : new Date(arrival);
  limit.setHours(24, 0, 0, 0);
  return { arrival, limit: limit.getTime() };
}

function weekdays(from: Date, count: number) {
  const date = new Date(from);
  let left = count;
  while (left > 0) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() % 6 !== 0) left -= 1;
  }
  return date;
}
