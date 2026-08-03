import {
  pgTable, text, timestamp, pgEnum, index, uniqueIndex, jsonb, integer,
} from 'drizzle-orm/pg-core';
import { specs } from './spec.js';
import { keyResults } from './strategy.js';
import { specLayerEnum } from './artifact.js';

export const changePackageTypeEnum = pgEnum('change_package_type', ['feature', 'tech_debt', 'hygiene']);
export const changePackageStatusEnum = pgEnum('change_package_status', ['analysis', 'design', 'sign_off', 'in_keel', 'building', 'merged']);
export const qualityDimensionEnum = pgEnum('quality_dimension', ['performance', 'security', 'reliability', 'maintainability', 'ux']);

export const changePackages = pgTable('change_packages', {
  id: text('id').primaryKey(),
  specId: text('spec_id').notNull().references(() => specs.id, { onDelete: 'cascade' }),
  type: changePackageTypeEnum('type').notNull(),
  title: text('title').notNull(),
  rationale: text('rationale').notNull().default(''),
  linkedKrId: text('linked_kr_id').references(() => keyResults.id, { onDelete: 'set null' }),
  qualityDimension: qualityDimensionEnum('quality_dimension'),
  status: changePackageStatusEnum('status').notNull().default('analysis'),
  createdById: text('created_by_id').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  mergedAt: timestamp('merged_at', { withTimezone: true }),
}, (t) => ({
  specIdx: index('change_packages_spec_idx').on(t.specId),
  statusIdx: index('change_packages_status_idx').on(t.status),
}));

export const changePackageLayers = pgTable('change_package_layers', {
  id: text('id').primaryKey(),
  packageId: text('package_id').notNull().references(() => changePackages.id, { onDelete: 'cascade' }),
  layer: specLayerEnum('layer').notNull(),
  content: jsonb('content').notNull().default({}),
  schemaVersion: integer('schema_version').notNull().default(2),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  packageIdx: index('change_package_layers_package_idx').on(t.packageId),
  unique: uniqueIndex('change_package_layers_unique_idx').on(t.packageId, t.layer),
}));
