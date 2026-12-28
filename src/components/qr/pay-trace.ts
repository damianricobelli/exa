import { continueTrace, getTraceData } from "@sentry/browser";
import { startInactiveSpan, type Span } from "@sentry/react-native";

import type { Hex } from "viem";

export type Trace = { code: string; hash?: Hex; root: Span; settle?: Span; span: Span };
export const screens = new Map<string, Span>();
export const traces = new Map<Hex, Trace>();

export function screen(code: string) {
  let span = screens.get(code);
  if (!span) {
    span = startInactiveSpan({ name: "pay", op: "pay", forceTransaction: true });
    screens.set(code, span);
  }
  return span;
}

export function cancel(code: string, status: string, error?: string) {
  for (const [nonceKey, trace] of traces) if (trace.code === code) finish(nonceKey, status, error);
}

export function finish(nonceKey: Hex, status: string, error?: string) {
  const trace = traces.get(nonceKey);
  if (!trace) return;
  traces.delete(nonceKey);
  for (const span of [trace.settle, trace.span, error ? undefined : trace.root]) {
    span?.setAttribute("pay.status", status);
    if (error) span?.setStatus({ code: 2, message: error });
    span?.end();
  }
  if (!error && screens.get(trace.code) === trace.root) screens.delete(trace.code);
}

export async function traced<T>(
  step: string,
  { nonce, parent, tag }: { nonce?: Hex; parent?: Span; tag?: (result: T) => Record<string, string | undefined> },
  run: (span: Span) => Promise<T>,
) {
  const options = { name: `pay ${step}`, op: `pay.${step}`, attributes: { "pay.nonce": nonce } };
  const span = parent || !nonce ? startInactiveSpan({ ...options, parentSpan: parent }) : startPaySpan(nonce, options);
  try {
    const result = await run(span);
    if (tag) span.setAttributes(tag(result));
    return result;
  } catch (error) {
    span.setStatus({ code: 2, message: "internal_error" });
    throw error;
  } finally {
    span.end();
  }
}

export function startPaySpan(nonceKey: Hex, options: Omit<Parameters<typeof startInactiveSpan>[0], "parentSpan">) {
  const traceId = nonceKey.slice(-32).toLowerCase();
  const spanId = traceId.slice(16);
  return continueTrace(
    {
      sentryTrace: `${traceId}-${spanId}-1`,
      baggage: [
        ...(getTraceData().baggage ?? "")
          .split(",")
          .filter((entry) => entry && !/^sentry-(?:trace_id|sampled|sample_rate|sample_rand|transaction)=/.test(entry)),
        `sentry-trace_id=${traceId}`,
        "sentry-sampled=true",
        "sentry-sample_rate=1",
        `sentry-sample_rand=${Number.parseInt(spanId.slice(3), 16) / 2 ** 52}`,
      ].join(","),
    },
    () => startInactiveSpan({ ...options, parentSpan: null, forceTransaction: true }),
  );
}
