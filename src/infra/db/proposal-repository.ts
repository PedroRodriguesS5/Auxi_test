import { eq, and } from 'drizzle-orm';
import { DbType } from '../../db/index.js';
import { proposals, proposalStatusHistory } from '../../db/schema.js';
import { Proposal, ProposalStatus } from '../../domain/types.js';

export async function findProposalById(db: DbType, id: string): Promise<Proposal | null> {
  const [found] = await db.select().from(proposals).where(eq(proposals.id, id));
  if (!found) return null;

  return {
    id: found.id,
    propertyId: found.propertyId,
    clientId: found.clientId,
    status: found.status as ProposalStatus,
    version: found.version,
    createdAt: found.createdAt,
    updatedAt: found.updatedAt,
  };
}

export async function findProposalByIdForUpdate(tx: any, id: string): Promise<Proposal | null> {
  const [found] = await tx
    .select()
    .from(proposals)
    .where(eq(proposals.id, id))
    .for('update');

  if (!found) return null;

  return {
    id: found.id,
    propertyId: found.propertyId,
    clientId: found.clientId,
    status: found.status as ProposalStatus,
    version: found.version,
    createdAt: found.createdAt,
    updatedAt: found.updatedAt,
  };
}

export async function createProposalInTx(
  tx: any,
  propertyId: string,
  clientId: string
): Promise<Proposal> {
  const [created] = await tx
    .insert(proposals)
    .values({
      propertyId,
      clientId,
      status: 'NOVA',
      version: 1,
    })
    .returning();

  return {
    id: created.id,
    propertyId: created.propertyId,
    clientId: created.clientId,
    status: created.status as ProposalStatus,
    version: created.version,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  };
}

export async function updateProposalStatus(
  db: any,
  id: string,
  status: ProposalStatus,
  expectedVersion: number
): Promise<Proposal> {
  const [updated] = await db
    .update(proposals)
    .set({
      status,
      version: expectedVersion + 1,
      updatedAt: new Date(),
    })
    .where(and(eq(proposals.id, id), eq(proposals.version, expectedVersion)))
    .returning();

  if (!updated) {
    throw new Error(`Proposal update failed. Concurrent modification detected or not found. ID: ${id}`);
  }

  return {
    id: updated.id,
    propertyId: updated.propertyId,
    clientId: updated.clientId,
    status: updated.status as ProposalStatus,
    version: updated.version,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function createAuditTrailEntry(
  db: any,
  proposalId: string,
  oldStatus: string,
  newStatus: string,
  changedBy: string = 'SYSTEM'
): Promise<void> {
  await db.insert(proposalStatusHistory).values({
    proposalId,
    oldStatus,
    newStatus,
    changedBy,
  });
}

export async function getProposalHistory(db: DbType, proposalId: string) {
  return await db
    .select()
    .from(proposalStatusHistory)
    .where(eq(proposalStatusHistory.proposalId, proposalId))
    .orderBy(proposalStatusHistory.createdAt);
}
