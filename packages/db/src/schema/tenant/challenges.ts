import {
  pgTable, text, integer, boolean, timestamp, pgEnum,
  index,
} from 'drizzle-orm/pg-core';

export const challengeSourceEnum = pgEnum('challenge_source', [
  'ai_session', 'ai_phase_gate', 'ai_red_team', 'author', 'reviewer', 'expert_pack',
]);

export const challengeTypeEnum = pgEnum('challenge_type', [
  'assumption', 'design_risk', 'security', 'regulatory', 'technical', 'market',
]);

export const challengeSeverityEnum = pgEnum('challenge_severity', [
  'critical', 'high', 'medium', 'low',
]);

export const challengeStatusEnum = pgEnum('challenge_status', [
  'open', 'resolved', 'deferred', 'wont_fix',
]);

export const challengeResolutionEnum = pgEnum('challenge_resolution', [
  'fixed', 'accepted', 'deferred', 'wont_fix',
]);

export const challenges = pgTable('challenges', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull(),
  source: challengeSourceEnum('source').notNull(),
  type: challengeTypeEnum('type').notNull(),
  severity: challengeSeverityEnum('severity').notNull().default('medium'),
  phase: text('phase'),
  title: text('title').notNull(),
  description: text('description').notNull(),
  suggestion: text('suggestion'),
  status: challengeStatusEnum('status').notNull().default('open'),
  isBlocking: boolean('is_blocking').notNull().default(false),
  sessionId: text('session_id'),
  dimensionIndex: integer('dimension_index'),
  response: text('response'),
  resolutionType: challengeResolutionEnum('resolution_type'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolvedBy: text('resolved_by'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index('challenges_spec_idx').on(t.specId),
  index('challenges_spec_status_idx').on(t.specId, t.status),
  index('challenges_source_idx').on(t.source),
]);
