import { eq, and } from 'drizzle-orm';
import { DbType } from '../../db/index.js';
import { properties } from '../../db/schema.js';
import { Property, PropertyStatus } from '../../domain/types.js';

export async function createProperty(
  db: DbType,
  ownerId: string,
  code: string,
  address: string
): Promise<Property> {
  const [created] = await db
    .insert(properties)
    .values({
      ownerId,
      code,
      address,
      status: 'AVAILABLE',
      version: 1,
    })
    .returning();

  return {
    id: created.id,
    ownerId: created.ownerId,
    code: created.code,
    address: created.address,
    status: created.status as PropertyStatus,
    version: created.version,
    createdAt: created.createdAt,
    updatedAt: created.updatedAt,
  };
}

export async function findPropertyById(db: DbType, id: string): Promise<Property | null> {
  const [found] = await db.select().from(properties).where(eq(properties.id, id));
  if (!found) return null;

  return {
    id: found.id,
    ownerId: found.ownerId,
    code: found.code,
    address: found.address,
    status: found.status as PropertyStatus,
    version: found.version,
    createdAt: found.createdAt,
    updatedAt: found.updatedAt,
  };
}

/**
 * Finds a property and locks its row for updates (Pessimistic Locking).
 * Must be executed within a transaction.
 */
export async function findPropertyByIdForUpdate(tx: any, id: string): Promise<Property | null> {
  const [found] = await tx
    .select()
    .from(properties)
    .where(eq(properties.id, id))
    .for('update');

  if (!found) return null;

  return {
    id: found.id,
    ownerId: found.ownerId,
    code: found.code,
    address: found.address,
    status: found.status as PropertyStatus,
    version: found.version,
    createdAt: found.createdAt,
    updatedAt: found.updatedAt,
  };
}

/**
 * Updates a property status inside a transaction (using optimistic concurrency control for general cases,
 * or as a direct write when held inside a pessimistic write lock transaction).
 */
export async function updatePropertyStatus(
  db: any,
  id: string,
  status: PropertyStatus,
  expectedVersion: number
): Promise<Property> {
  const [updated] = await db
    .update(properties)
    .set({
      status,
      version: expectedVersion + 1,
      updatedAt: new Date(),
    })
    .where(and(eq(properties.id, id), eq(properties.version, expectedVersion)))
    .returning();

  if (!updated) {
    throw new Error(`Property update failed. Possible concurrent update or property not found. ID: ${id}`);
  }

  return {
    id: updated.id,
    ownerId: updated.ownerId,
    code: updated.code,
    address: updated.address,
    status: updated.status as PropertyStatus,
    version: updated.version,
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}
