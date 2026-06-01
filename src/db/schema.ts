import { pgTable, uuid, text, integer, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const owners = pgTable('owners', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const clients = pgTable('clients', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const properties = pgTable('properties', {
  id: uuid('id').primaryKey().defaultRandom(),
  ownerId: uuid('owner_id').notNull().references(() => owners.id),
  code: text('code').notNull().unique(),
  address: text('address').notNull(),
  status: text('status', { enum: ['AVAILABLE', 'IN_NEGOTIATION', 'RENTED'] }).notNull().default('AVAILABLE'),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const proposals = pgTable('proposals', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyId: uuid('property_id').notNull().references(() => properties.id),
  clientId: uuid('client_id').notNull().references(() => clients.id),
  status: text('status', {
    enum: ['NOVA', 'ANALISE_CREDITO', 'CONTRATO_EMITIDO', 'ASSINADO', 'ATIVO', 'REPROVADA', 'CANCELADA'],
  }).notNull().default('NOVA'),
  version: integer('version').notNull().default(1),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const proposalStatusHistory = pgTable('proposal_status_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  proposalId: uuid('proposal_id').notNull().references(() => proposals.id),
  oldStatus: text('old_status').notNull(),
  newStatus: text('new_status').notNull(),
  changedBy: text('changed_by').notNull().default('SYSTEM'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Relationships
export const ownersRelations = relations(owners, ({ many }) => ({
  properties: many(properties),
}));

export const propertiesRelations = relations(properties, ({ one, many }) => ({
  owner: one(owners, {
    fields: [properties.ownerId],
    references: [owners.id],
  }),
  proposals: many(proposals),
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  proposals: many(proposals),
}));

export const proposalsRelations = relations(proposals, ({ one, many }) => ({
  property: one(properties, {
    fields: [proposals.propertyId],
    references: [properties.id],
  }),
  client: one(clients, {
    fields: [proposals.clientId],
    references: [clients.id],
  }),
  history: many(proposalStatusHistory),
}));

export const proposalStatusHistoryRelations = relations(proposalStatusHistory, ({ one }) => ({
  proposal: one(proposals, {
    fields: [proposalStatusHistory.proposalId],
    references: [proposals.id],
  }),
}));
