const MAX_UNCONFIRMED_RETRIES = 10;

export default function shouldWait(
  reason: "NotNext" | "Timelocked",
  { nonce, retryCount }: { nonce: bigint; retryCount: number },
  pending: readonly { nonce: bigint; unlock: bigint }[],
  latest: bigint,
) {
  return (
    retryCount < MAX_UNCONFIRMED_RETRIES ||
    pending.some((queued) =>
      reason === "NotNext" ? queued.nonce < nonce : queued.nonce === nonce && queued.unlock > latest,
    )
  );
}
