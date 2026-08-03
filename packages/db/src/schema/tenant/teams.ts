import {
  pgTable, text, timestamp, pgEnum, index, uniqueIndex,
} from 'drizzle-orm/pg-core';
import { portfolioNodes } from './strategy.js';
import { specs } from './spec.js';

export const teamMemberRoleEnum = pgEnum('team_member_role', ['lead', 'member']);
export const moduleStatusEnum = pgEnum('module_status', ['active', 'archived']);
export const specModuleRoleEnum = pgEnum('spec_module_role', ['owner', 'contributor']);

export const teams = pgTable('teams', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const teamMembers = pgTable('team_members', {
  id: text('id').primaryKey(),
  teamId: text('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull(),
  role: teamMemberRoleEnum('role').notNull().default('member'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  teamIdx: index('team_members_team_idx').on(t.teamId),
  userIdx: index('team_members_user_idx').on(t.userId),
  unique: uniqueIndex('team_members_unique_idx').on(t.teamId, t.userId),
}));

export const modules = pgTable('modules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  domainNodeId: text('domain_node_id').notNull().references(() => portfolioNodes.id, { onDelete: 'restrict' }),
  teamId: text('team_id').notNull().references(() => teams.id, { onDelete: 'restrict' }),
  status: moduleStatusEnum('status').notNull().default('active'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  domainIdx: index('modules_domain_idx').on(t.domainNodeId),
  teamIdx: index('modules_team_idx').on(t.teamId),
}));

export const specModuleAssignments = pgTable('spec_module_assignments', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  moduleId: text('module_id').notNull().references(() => modules.id, { onDelete: 'cascade' }),
  role: specModuleRoleEnum('role').notNull().default('owner'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  specIdx: index('spec_module_assignments_spec_idx').on(t.specId),
  moduleIdx: index('spec_module_assignments_module_idx').on(t.moduleId),
  unique: uniqueIndex('spec_module_assignments_unique_idx').on(t.specId, t.moduleId),
}));
