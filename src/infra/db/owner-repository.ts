import { eq } from 'drizzle-orm';
import { DbType } from '../../db/index.js';
import { owners } from '../../db/schema.js';
import { Owner } from '../../domain/types.js';

export async function createOwner(db: DbType, name: string, email: string): Promise<Owner> {
  const [created] = await db
    .insert(owners)
    .values({
      name,
      email,
    })
    .returning();

  return {
    id: created.id,
    name: created.name,
    email: created.email,
    createdAt: created.createdAt,
  };
}

export async function findOwnerById(db: DbType, id: string): Promise<Owner | null> {
  const [found] = await db.select().from(owners).where(eq(owners.id, id));
  if (!found) return null;

  return {
    id: found.id,
    name: found.name,
    email: found.email,
    createdAt: found.createdAt,
  };
}
