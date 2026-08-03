import { logs, SeverityNumber } from '@opentelemetry/api-logs';
import { trace } from '@opentelemetry/api';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type LogContext = Record<string, unknown>;

const SEVERITY: Record<LogLevel, SeverityNumber> = {
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

const LEVELS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const MIN = LEVELS[(process.env['LOG_LEVEL'] as LogLevel) ?? 'info'] ?? 20;

// Resolved lazily — LoggerProvider is registered by @vercel/otel at startup
let _logger: ReturnType<typeof logs.getLogger> | null = null;
function getOtelLogger() {
  _logger ??= logs.getLogger('crucible-web', '0.1.0');
  return _logger;
}

function flattenAttrs(ctx?: LogContext): Record<string, string | number | boolean> {
  if (!ctx) return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(ctx)) {
    out[k] = typeof v === 'object' ? JSON.stringify(v) : (v as string | number | boolean);
  }
  return out;
}

function emit(level: LogLevel, msg: string, ctx?: LogContext): void {
  if (LEVELS[level] < MIN) return;

  // Emit via OTel Logs API → Collector → Loki (trace ID auto-attached from active span)
  getOtelLogger().emit({
    severityNumber: SEVERITY[level],
    severityText: level.toUpperCase(),
    body: msg,
    attributes: {
      'service.name': 'crucible-web',
      ...flattenAttrs(ctx),
    },
  });

  // Also mirror to stdout — useful in dev and as a fallback
  const entry = { level, time: Date.now(), service: 'crucible-web', msg, ...ctx };
  if (level === 'error' || level === 'warn') {
    console.error(JSON.stringify(entry));
  } else if (LEVELS[level] >= LEVELS['info']) {
    console.log(JSON.stringify(entry));
  }
}

export type ChildLogger = {
  debug(msg: string, ctx?: LogContext): void;
  info(msg: string, ctx?: LogContext): void;
  warn(msg: string, ctx?: LogContext): void;
  error(msg: string, ctx?: LogContext): void;
};

export const logger = {
  debug: (msg: string, ctx?: LogContext) => emit('debug', msg, ctx),
  info: (msg: string, ctx?: LogContext) => emit('info', msg, ctx),
  warn: (msg: string, ctx?: LogContext) => emit('warn', msg, ctx),
  error: (msg: string, ctx?: LogContext) => emit('error', msg, ctx),
  child: (base: LogContext): ChildLogger => ({
    debug: (msg, ctx) => emit('debug', msg, { ...base, ...ctx }),
    info: (msg, ctx) => emit('info', msg, { ...base, ...ctx }),
    warn: (msg, ctx) => emit('warn', msg, { ...base, ...ctx }),
    error: (msg, ctx) => emit('error', msg, { ...base, ...ctx }),
  }),
};

// Re-export active span context helper — useful for attaching trace IDs to logs
export function activeTraceId(): string | undefined {
  return trace.getActiveSpan()?.spanContext().traceId;
}
