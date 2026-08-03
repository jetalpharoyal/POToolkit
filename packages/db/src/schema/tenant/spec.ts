import {
  pgTable, text, integer, boolean, timestamp, jsonb, pgEnum,
  index, uniqueIndex,
} from 'drizzle-orm/pg-core';

import { portfolioNodes } from './strategy.js';

export const specPhaseEnum = pgEnum('spec_phase', [
  'idea_capture', 'foundation_input', 'framing', 'journey', 'process', 'data',
  'edge_cases', 'nfr', 'regulatory', 'red_team', 'synthesis', 'published',
]);
export const specStatusEnum = pgEnum('spec_status', ['active', 'published', 'archived']);
export const gapClassEnum = pgEnum('gap_classification', ['Missing', 'NeedsDepth', 'Strong']);
export const pillarEnum = pgEnum('pillar', [
  'desirability', 'viability', 'feasibility', 'strategic_fit', 'regulatory',
]);
export const assumptionStatusEnum = pgEnum('assumption_status', [
  'open', 'validated', 'expired', 'invalidated',
]);
export const collaboratorRoleEnum = pgEnum('collaborator_role', ['editor', 'commenter']);

export type ImpactMapDeltaType = 'NEW' | 'MODIFIED' | 'RETIRED' | 'UNCHANGED' | 'CONSTRAINS' | 'OPEN';
export interface ImpactMapItem {
  stableKey: string;
  kind: string;
  summary: string;
  deltaType: ImpactMapDeltaType;
  note: string;
}

export type ScopeVerdict = 'right_sized' | 'borderline' | 'too_big';

/** Deterministic counts derived from the impact map — the objective scope meter. */
export interface ScopeSignals {
  totalRows: number;
  modified: number;
  added: number;
  constrains: number;
  unchanged: number;
  open: number;
  /** Distinct kinds with a MODIFIED or NEW delta. */
  kindsTouched: number;
  journeySteps: number;
  rules: number;
  entities: number;
  metrics: number;
  decisions: number;
}

export interface ScopeSlice {
  name: string;
  scope: string;
  rationale: string;
  dependsOn: string[];
}

export interface ScopeAssessment {
  verdict: ScopeVerdict;
  reasoning: string;
  coherenceNotes: string[];
  splitSuggestion: {
    approach: string;
    slices: ScopeSlice[];
    parentNote: string;
  } | null;
  signals: ScopeSignals;
  override: {
    decision: 'proceed' | 'split';
    rationale: string;
    decidedAt: string;
  } | null;
  generatedAt: string;
}

export const specs = pgTable('specs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  domainStrategyObjectId: text('domain_strategy_object_id').notNull()
    .references(() => portfolioNodes.id, { onDelete: 'restrict' }),
  playbook: text('playbook').notNull().default('generic_saas'),
  phase: specPhaseEnum('phase').notNull().default('foundation_input'),
  status: specStatusEnum('status').notNull().default('active'),
  ideaDescription: text('idea_description'),
  linkedKrIds: jsonb('linked_kr_ids').$type<string[]>().notNull().default([]),
  impactMap: jsonb('impact_map').$type<ImpactMapItem[]>(),
  scopeAssessment: jsonb('scope_assessment').$type<ScopeAssessment>(),
  authorId: text('author_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  authorIdx: index('specs_author_idx').on(t.authorId),
  strategyIdx: index('specs_strategy_object_idx').on(t.domainStrategyObjectId),
}));

export const foundationInputs = pgTable('foundation_inputs', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  contentHash: text('content_hash'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: uniqueIndex('foundation_inputs_spec_idx').on(t.specId),
}));

export const foundationDimensions = pgTable('foundation_dimensions', {
  id: text('id').primaryKey(),
  foundationInputId: text('foundation_input_id').notNull()
    .references(() => foundationInputs.id, { onDelete: 'cascade' }),
  dimensionIndex: integer('dimension_index').notNull(),
  label: text('label').notNull(),
  pillar: pillarEnum('pillar').notNull(),
  content: text('content').notNull().default(''),
  wordCount: integer('word_count').notNull().default(0),
  confidencePct: integer('confidence_pct').notNull().default(0),
  isNonDeferrable: boolean('is_non_deferrable').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  foundationIdx: index('foundation_dimensions_input_idx').on(t.foundationInputId),
  dimIdxUnique: uniqueIndex('foundation_dimensions_unique_idx').on(
    t.foundationInputId, t.dimensionIndex
  ),
}));

export const elicitationSessions = pgTable('elicitation_sessions', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  phase: specPhaseEnum('phase').notNull().default('foundation_input'),
  status: text('status').notNull().default('active'),
  currentChallengeId: text('current_challenge_id'),
  sessionData: jsonb('session_data'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('elicitation_sessions_spec_idx').on(t.specId),
}));

export const assumptions = pgTable('assumptions', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  text: text('text').notNull(),
  owner: text('owner').notNull(),
  confidencePct: integer('confidence_pct').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  status: assumptionStatusEnum('status').notNull().default('open'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolutionNote: text('resolution_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('assumptions_spec_idx').on(t.specId),
  statusIdx: index('assumptions_status_idx').on(t.status),
  expiryIdx: index('assumptions_expiry_idx').on(t.expiresAt),
}));

export const challengeLedger = pgTable('challenge_ledger', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  sessionId: text('session_id').notNull().references(() => elicitationSessions.id, { onDelete: 'cascade' }),
  phase: specPhaseEnum('phase').notNull(),
  dimensionTarget: integer('dimension_target'),
  challengeText: text('challenge_text').notNull(),
  whyItMatters: text('why_it_matters').notNull(),
  resolutionPaths: jsonb('resolution_paths').notNull(),
  response: text('response'),
  resolutionType: text('resolution_type'),
  isMandatory: boolean('is_mandatory').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('challenge_ledger_spec_idx').on(t.specId),
}));

export const specCollaborators = pgTable('spec_collaborators', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull(),
  role: collaboratorRoleEnum('role').notNull(),
  addedBy: text('added_by').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specUserUnique: uniqueIndex('spec_collaborators_spec_user_idx').on(t.specId, t.userId),
  userIdx: index('spec_collaborators_user_idx').on(t.userId),
}));
