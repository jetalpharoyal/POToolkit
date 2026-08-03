import {
  pgTable, text, integer, timestamp, jsonb, pgEnum,
  index, uniqueIndex,
} from 'drizzle-orm/pg-core';

import { portfolioNodes } from './strategy.js';
import { specs } from './spec.js';

/**
 * Initiative planning (FR-IN-01..08): an Initiative is a planning container
 * above specs — a large PRD goes in, the planner agent proposes epics along
 * value seams, the PO edits the breakdown, and each epic becomes a seeded
 * spec running the standard pipeline. Epics are specs; no parallel artifact
 * hierarchy.
 */

export const initiativeStatusEnum = pgEnum('initiative_status', [
  'planning', 'in_progress', 'complete',
]);

/** requirementId → epicId; every PRD requirement maps to exactly one epic (FR-IN-03). */
export type CoverageMatrix = Record<string, string>;

/** requirementId → one-line requirement text minted by the planner from the PRD (FR-IN-03). */
export type RequirementTexts = Record<string, string>;

export const initiatives = pgTable('initiatives', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  prdText: text('prd_text').notNull(),
  domainStrategyObjectId: text('domain_strategy_object_id').notNull()
    .references(() => portfolioNodes.id, { onDelete: 'restrict' }),
  authorId: text('author_id').notNull(),
  status: initiativeStatusEnum('status').notNull().default('planning'),
  coverageMatrix: jsonb('coverage_matrix').$type<CoverageMatrix>(),
  requirementTexts: jsonb('requirement_texts').$type<RequirementTexts>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  authorIdx: index('initiatives_author_idx').on(t.authorId),
  domainIdx: index('initiatives_domain_idx').on(t.domainStrategyObjectId),
}));

export const initiativeEpics = pgTable('initiative_epics', {
  id: text('id').primaryKey(),
  initiativeId: text('initiative_id').notNull()
    .references(() => initiatives.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  scope: text('scope').notNull(),
  rationale: text('rationale').notNull().default(''),
  /** Sibling epic ids this epic depends on (DAG — cycles rejected at edit time, FR-IN-06). */
  dependsOn: jsonb('depends_on').$type<string[]>().notNull().default([]),
  position: integer('position').notNull().default(0),
  /** Set once the epic has been converted into a spec (FR-IN-05) — locked for re-planning. */
  specId: text('spec_id').references(() => specs.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  initiativeIdx: index('initiative_epics_initiative_idx').on(t.initiativeId),
  initiativePositionUnique: uniqueIndex('initiative_epics_position_idx').on(t.initiativeId, t.position),
}));
