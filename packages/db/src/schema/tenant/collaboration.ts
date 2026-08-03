/**
 * Collaboration schema — sign-off workflow, SME packs, approval certificates.
 * FR-NEW-011: sign-off workflow is MUST for regulated tenants.
 * BR-010: SME questions deduplicated across concurrent specs.
 */
import {
  pgTable, text, integer, boolean, timestamp, jsonb, pgEnum, index, uniqueIndex,
} from 'drizzle-orm/pg-core';
import { specs } from './spec.js';
import { specVersions, specLayerEnum } from './artifact.js';
import { userRoleEnum, users } from './identity.js';

export const signOffStatusEnum = pgEnum('sign_off_status', ['pending', 'in_review', 'approved', 'rejected']);
export const smePackStatusEnum = pgEnum('sme_pack_status', ['draft', 'sent', 'partially_answered', 'complete']);

export const signOffWorkflows = pgTable('sign_off_workflows', {
  id: text('id').primaryKey(),
  specVersionId: text('spec_version_id').notNull().references(() => specVersions.id, { onDelete: 'cascade' }),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  status: signOffStatusEnum('status').notNull().default('pending'),
  requiredRoles: jsonb('required_roles').notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specVersionIdx: uniqueIndex('sign_off_workflows_version_idx').on(t.specVersionId),
  specIdx: index('sign_off_workflows_spec_idx').on(t.specId),
}));

export const signOffApprovals = pgTable('sign_off_approvals', {
  id: text('id').primaryKey(),
  workflowId: text('workflow_id').notNull().references(() => signOffWorkflows.id, { onDelete: 'cascade' }),
  reviewerRole: text('reviewer_role').notNull(),
  reviewerId: text('reviewer_id'),
  layersToReview: jsonb('layers_to_review').notNull(),
  // Scopes this approval to one layer (tech_lead: one row per layer). Null for
  // whole-version roles (compliance/legal/risk/domain_sme) — unchanged behavior.
  layer: specLayerEnum('layer'),
  status: signOffStatusEnum('status').notNull().default('pending'),
  slaDeadlineAt: timestamp('sla_deadline_at', { withTimezone: true }).notNull(),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  workflowIdx: index('sign_off_approvals_workflow_idx').on(t.workflowId),
  roleStatusIdx: index('sign_off_approvals_role_status_idx').on(t.reviewerRole, t.status),
}));

export const approvalCertificates = pgTable('approval_certificates', {
  id: text('id').primaryKey(),
  workflowId: text('workflow_id').notNull().references(() => signOffWorkflows.id, { onDelete: 'cascade' }),
  specVersionId: text('spec_version_id').notNull().references(() => specVersions.id, { onDelete: 'cascade' }),
  approversSnapshot: jsonb('approvers_snapshot').notNull(),
  generatedAt: timestamp('generated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  workflowIdx: uniqueIndex('approval_certificates_workflow_idx').on(t.workflowId),
  specVersionIdx: uniqueIndex('approval_certificates_spec_version_idx').on(t.specVersionId),
}));

export const smePacks = pgTable('sme_packs', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  assigneeEmail: text('assignee_email').notNull(),
  assigneeName: text('assignee_name').notNull(),
  assigneeUserId: text('assignee_user_id').references(() => users.id, { onDelete: 'set null' }),
  channel: text('channel').notNull().default('email'),
  channelTarget: text('channel_target'),
  effortEstimateMinutes: integer('effort_estimate_minutes').notNull().default(12),
  status: smePackStatusEnum('status').notNull().default('draft'),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  workosInvitationId: text('workos_invitation_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('sme_packs_spec_idx').on(t.specId),
  statusIdx: index('sme_packs_status_idx').on(t.status),
  assigneeUserIdx: index('sme_packs_assignee_user_idx').on(t.assigneeUserId),
}));

export const smeQuestions = pgTable('sme_questions', {
  id: text('id').primaryKey(),
  packId: text('pack_id').notNull().references(() => smePacks.id, { onDelete: 'cascade' }),
  specId: text('spec_id').notNull(),
  questionText: text('question_text').notNull(),
  dimensionIndex: integer('dimension_index'),
  dimensionLabel: text('dimension_label'),
  deduplicationHash: text('deduplication_hash').notNull(),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  packIdx: index('sme_questions_pack_idx').on(t.packId),
  dedupIdx: uniqueIndex('sme_questions_dedup_idx').on(t.specId, t.deduplicationHash),
}));

export const smeAnswers = pgTable('sme_answers', {
  id: text('id').primaryKey(),
  questionId: text('question_id').notNull().references(() => smeQuestions.id, { onDelete: 'cascade' }),
  packId: text('pack_id').notNull(),
  answerText: text('answer_text').notNull(),
  attributionName: text('attribution_name').notNull(),
  mergedIntoSpecAt: timestamp('merged_into_spec_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  questionIdx: uniqueIndex('sme_answers_question_idx').on(t.questionId),
}));

export const userInvitations = pgTable('user_invitations', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  role: userRoleEnum('role').notNull().default('expert'),
  packId: text('pack_id').references(() => smePacks.id, { onDelete: 'set null' }),
  workosInvitationId: text('workos_invitation_id'),
  status: text('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  emailStatusIdx: index('user_invitations_email_status_idx').on(t.email, t.status),
}));
