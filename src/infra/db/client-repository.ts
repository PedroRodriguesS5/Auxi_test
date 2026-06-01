import { eq } from 'drizzle-orm';
import { DbType } from '../../db/index.js';
import { clients } from '../../db/schema.js';
import { Client } from '../../domain/types.js';

export async function createClient(db: DbType, name: string, email: string): Promise<Client> {
  const [created] = await db
    .insert(clients)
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

export async function findClientById(db: DbType, id: string): Promise<Client | null> {
  const [found] = await db.select().from(clients).where(eq(clients.id, id));
  if (!found) return null;

  return {
    id: found.id,
    name: found.name,
    email: found.email,
    createdAt: found.createdAt,
  };
}
