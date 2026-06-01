import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { db, pool } from '../db/index.js';
import { owners, clients, properties, proposals, proposalStatusHistory } from '../db/schema.js';
import { eq } from 'drizzle-orm';

const agent = request(app);

describe('Rental Pipeline Concurrency Tests (Race Conditions)', () => {
  beforeAll(async () => {
    await db.delete(proposalStatusHistory);
    await db.delete(proposals);
    await db.delete(properties);
    await db.delete(clients);
    await db.delete(owners);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('should prevent race conditions by allowing only one of 50 concurrent proposals to succeed', async () => {
    // 1. Create one owner and one client
    const ownerRes = await agent
      .post('/owners')
      .send({ name: 'Concurrency Owner', email: 'owner@concurrency.com' });
    const ownerId = ownerRes.body.id;

    const clientRes = await agent
      .post('/clients')
      .send({ name: 'Concurrency Client', email: 'client@concurrency.com' });
    const clientId = clientRes.body.id;

    // 2. Create one AVAILABLE property
    const propRes = await agent
      .post('/properties')
      .send({
        ownerId,
        code: 'PROP-CONCUR-TEST',
        address: '200 Concurrency St',
      });
    const propertyId = propRes.body.id;

    console.log(`[Concurrency Test] Starting 50 concurrent proposal requests for property: ${propertyId}...`);

    // 3. Trigger 50 concurrent proposal creation requests
    const requests = Array.from({ length: 50 }).map(() =>
      agent.post('/proposals').send({ propertyId, clientId })
    );

    const responses = await Promise.all(requests);

    // 4. Validate that exactly one proposal was created successfully
    const successResponses = responses.filter((r) => r.status === 201);
    const conflictResponses = responses.filter((r) => r.status === 409);

    console.log(`[Concurrency Test] Completed. Successes: ${successResponses.length}, Conflicts: ${conflictResponses.length}`);

    expect(successResponses.length).toBe(1);
    expect(conflictResponses.length).toBe(49);

    // 5. Verify database integrity
    const allProposals = await db.select().from(proposals).where(eq(proposals.propertyId, propertyId));
    expect(allProposals.length).toBe(1);

    const [prop] = await db.select().from(properties).where(eq(properties.id, propertyId));
    expect(prop.status).toBe('IN_NEGOTIATION');
  });
});
