/**
 * Spec artifact schema — SpecVersion and SpecLayer.
 * Each published spec gets a SpecVersion; each version has 5 SpecLayer rows (L1–L5).
 * Layer content stored as JSONB (flexible across schema versions).
 * Append-only: no UPDATE on published versions.
 */
import {
  pgTable, text, integer, boolean, timestamp, jsonb, pgEnum, index, uniqueIndex,
} from 'drizzle-orm/pg-core';
import { specs } from './spec.js';

export const specLayerEnum = pgEnum('spec_layer', ['L1', 'L2', 'L3', 'L4', 'L5']);
export const artifactStatusEnum = pgEnum('artifact_status', ['draft', 'published', 'superseded']);
export const findingSeverityEnum = pgEnum('finding_severity', ['critical', 'high', 'medium', 'low']);
export const rtfResolutionTypeEnum = pgEnum('rtf_resolution_type', ['accepted', 'deferred', 'fixed', 'wont_fix']);

export const specVersions = pgTable('spec_versions', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull().default(1),
  status: artifactStatusEnum('status').notNull().default('draft'),
  acLintPassed: boolean('ac_lint_passed'),
  acLintErrors: jsonb('ac_lint_errors'),
  redTeamPassed: boolean('red_team_passed'),
  foundationContentHash: text('foundation_content_hash'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  publishedBy: text('published_by'),
  approvalCertificateId: text('approval_certificate_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('spec_versions_spec_idx').on(t.specId),
  specVersionUnique: uniqueIndex('spec_versions_unique_idx').on(t.specId, t.versionNumber),
}));

export const specLayers = pgTable('spec_layers', {
  id: text('id').primaryKey(),
  specVersionId: text('spec_version_id').notNull().references(() => specVersions.id, { onDelete: 'cascade' }),
  layer: specLayerEnum('layer').notNull(),
  content: jsonb('content').notNull(),
  schemaVersion: integer('schema_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  versionIdx: index('spec_layers_version_idx').on(t.specVersionId),
  layerUnique: uniqueIndex('spec_layers_unique_idx').on(t.specVersionId, t.layer),
}));

export const redTeamFindings = pgTable('red_team_findings', {
  id: text('id').primaryKey(),
  specVersionId: text('spec_version_id').notNull().references(() => specVersions.id, { onDelete: 'cascade' }),
  checkNumber: integer('check_number').notNull(),
  severity: findingSeverityEnum('severity').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  suggestion: text('suggestion').notNull(),
  resolutionType: rtfResolutionTypeEnum('resolution_type'),
  resolutionNote: text('resolution_note'),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  isBlocking: boolean('is_blocking').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  versionIdx: index('red_team_findings_version_idx').on(t.specVersionId),
  checkIdx: index('red_team_findings_check_idx').on(t.checkNumber),
}));
