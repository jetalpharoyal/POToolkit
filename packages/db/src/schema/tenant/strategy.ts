import {
  pgTable, text, integer, real, boolean, timestamp, pgEnum, index,
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';

export const portfolioLevelEnum = pgEnum('portfolio_level', [
  'enterprise', 'portfolio', 'product', 'domain',
]);
export const strategyStatusEnum = pgEnum('strategy_status', ['active', 'archived', 'draft']);

export const portfolioNodes = pgTable('portfolio_nodes', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default(''),
  objectiveText: text('objective_text').notNull(),
  level: portfolioLevelEnum('level').notNull(),
  parentNodeId: text('parent_node_id').references((): AnyPgColumn => portfolioNodes.id, { onDelete: 'set null' }),
  ownerId: text('owner_id').notNull(),
  validUntil: timestamp('valid_until', { withTimezone: true }).notNull(),
  status: strategyStatusEnum('status').notNull().default('active'),
  activePlaybook: text('active_playbook').notNull().default('generic_saas'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  levelIdx: index('portfolio_nodes_level_idx').on(t.level),
  parentIdx: index('portfolio_nodes_parent_idx').on(t.parentNodeId),
  statusIdx: index('portfolio_nodes_status_idx').on(t.status),
}));

export const keyResults = pgTable('key_results', {
  id: text('id').primaryKey(),
  nodeId: text('node_id').notNull().references(() => portfolioNodes.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  target: real('target').notNull(),
  current: real('current').notNull().default(0),
  unit: text('unit').notNull(),
  inverse: boolean('inverse').notNull().default(false), // true = lower-is-better metric
  contributionWeightPct: integer('contribution_weight_pct').notNull().default(0),
  baselineSource: text('baseline_source'),
  baselineMeasuredAt: timestamp('baseline_measured_at', { withTimezone: true }),
  baselineConfidence: text('baseline_confidence'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  nodeIdx: index('key_results_node_idx').on(t.nodeId),
}));

export const guardrails = pgTable('guardrails', {
  id: text('id').primaryKey(),
  nodeId: text('node_id').notNull().references(() => portfolioNodes.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  nodeIdx: index('guardrails_node_idx').on(t.nodeId),
}));
