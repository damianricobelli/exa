export default function statementBalance({
  owed,
  paid,
  position,
  purchases,
}: {
  owed: number;
  paid: number;
  position: number;
  purchases: number;
}) {
  const loan = position + paid - purchases;
  return { due: position > 0 ? owed : Math.max(purchases - paid, 0), loan: loan < 0.01 ? 0 : loan };
}
