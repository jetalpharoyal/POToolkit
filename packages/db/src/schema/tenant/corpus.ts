import { pgTable, text, integer, timestamp, pgEnum, index, uniqueIndex } from 'drizzle-orm/pg-core';

import { portfolioNodes } from './strategy.js';

export const corpusTierEnum = pgEnum('corpus_tier', ['enterprise', 'application', 'product']);
export const baselineKindEnum = pgEnum('baseline_kind', [
  'business_rule', 'decision', 'journey_step', 'entity', 'metric',
]);
export const baselineConfidenceEnum = pgEnum('baseline_confidence', ['high', 'medium', 'low']);

export const corpusFiles = pgTable('corpus_files', {
  id: text('id').primaryKey(),
  fileName: text('file_name').notNull(),
  tier: corpusTierEnum('tier').notNull().default('application'),
  content: text('content').notNull(),
  fileSize: integer('file_size').notNull().default(0),
  uploadedBy: text('uploaded_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const baselineItems = pgTable('baseline_items', {
  id: text('id').primaryKey(),
  domainNodeId: text('domain_node_id').references(() => portfolioNodes.id, { onDelete: 'set null' }),
  kind: baselineKindEnum('kind').notNull(),
  stableKey: text('stable_key').notNull(),
  summary: text('summary').notNull(),
  detail: text('detail'),
  sourceFile: text('source_file'),
  freshnessDate: text('freshness_date'),
  confidence: baselineConfidenceEnum('confidence').notNull().default('medium'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  stableKeyIdx: uniqueIndex('baseline_items_stable_key_idx').on(t.stableKey),
  domainNodeIdx: index('baseline_items_domain_node_idx').on(t.domainNodeId),
  kindIdx: index('baseline_items_kind_idx').on(t.kind),
}));
