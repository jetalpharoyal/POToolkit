import { trace, SpanStatusCode, type Span } from '@opentelemetry/api';

export const tracer = trace.getTracer('crucible-engine', '0.1.0');
export { SpanStatusCode, type Span };
