import type { NextRequest, NextResponse } from 'next/server';
import { trace } from '@opentelemetry/api';

type AnyContext = { params?: Record<string, string> | Promise<Record<string, string>> };
type RouteHandler<C extends AnyContext = AnyContext> = (
  req: NextRequest,
  ctx: C
) => Promise<NextResponse>;

// Enriches the OTel span that Next.js auto-creates for each request.
// HTTP spans are created automatically by @vercel/otel — this adds route-level attributes.
export function withLogging<C extends AnyContext = AnyContext>(
  handler: RouteHandler<C>
): RouteHandler<C> {
  return async (req: NextRequest, ctx: C): Promise<NextResponse> => {
    const span = trace.getActiveSpan();
    if (span) {
      span.setAttributes({
        'http.method': req.method,
        'http.route': req.nextUrl.pathname,
      });
    }

    try {
      const res = await handler(req, ctx);
      span?.setAttribute('http.status_code', res.status);
      return res;
    } catch (err) {
      span?.recordException(err instanceof Error ? err : new Error(String(err)));
      throw err;
    }
  };
}
