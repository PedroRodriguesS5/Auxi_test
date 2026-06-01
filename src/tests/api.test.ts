import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { db, pool } from '../db/index.js';
import { owners, clients, properties, proposals, proposalStatusHistory } from '../db/schema.js';
import { eq } from 'drizzle-orm';

// Supertest types are compatible with express app
const agent = request(app);

describe('Rental Pipeline API Integration Tests', () => {
  beforeAll(async () => {
    // Clear DB records before tests
    await db.delete(proposalStatusHistory);
    await db.delete(proposals);
    await db.delete(properties);
    await db.delete(clients);
    await db.delete(owners);
  });

  afterAll(async () => {
    // Close db connection pool after tests
    await pool.end();
  });

  let ownerId: string;
  let clientId: string;
  let propertyId: string;
  let proposalId: string;

  it('should create an owner', async () => {
    const res = await agent
      .post('/owners')
      .send({ name: 'Owner Test', email: 'owner@test.com' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe('Owner Test');
    ownerId = res.body.id;
  });

  it('should create a client', async () => {
    const res = await agent
      .post('/clients')
      .send({ name: 'Client Test', email: 'client@test.com' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe('Client Test');
    clientId = res.body.id;
  });

  it('should create a property', async () => {
    const res = await agent
      .post('/properties')
      .send({
        ownerId,
        code: 'PROP-INT-TEST',
        address: '100 Test St',
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('AVAILABLE');
    propertyId = res.body.id;
  });

  it('should create a proposal and transition property to IN_NEGOTIATION', async () => {
    const res = await agent
      .post('/proposals')
      .send({ propertyId, clientId });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('NOVA');
    proposalId = res.body.id;

    // Verify property status in DB
    const [prop] = await db.select().from(properties).where(eq(properties.id, propertyId));
    expect(prop.status).toBe('IN_NEGOTIATION');
  });

  it('should refuse to create a second proposal for the same property', async () => {
    const res = await agent
      .post('/proposals')
      .send({ propertyId, clientId });

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('Property is not available');
  });

  it('should fail status transition when pular etapas (skipping steps: NOVA -> ASSINADO)', async () => {
    const res = await agent
      .patch(`/proposals/${proposalId}/status`)
      .send({ status: 'ASSINADO' });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('Invalid status transition');
  });

  it('should successfully transition status NOVA -> ANALISE_CREDITO', async () => {
    const res = await agent
      .patch(`/proposals/${proposalId}/status`)
      .send({ status: 'ANALISE_CREDITO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ANALISE_CREDITO');
  });

  it('should successfully transition ANALISE_CREDITO -> CONTRATO_EMITIDO', async () => {
    const res = await agent
      .patch(`/proposals/${proposalId}/status`)
      .send({ status: 'CONTRATO_EMITIDO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONTRATO_EMITIDO');
  });

  it('should successfully transition CONTRATO_EMITIDO -> ASSINADO', async () => {
    const res = await agent
      .patch(`/proposals/${proposalId}/status`)
      .send({ status: 'ASSINADO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ASSINADO');
  });

  it('should transition ASSINADO -> ATIVO and set property to RENTED', async () => {
    const res = await agent
      .patch(`/proposals/${proposalId}/status`)
      .send({ status: 'ATIVO' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ATIVO');

    // Verify property is now RENTED
    const [prop] = await db.select().from(properties).where(eq(properties.id, propertyId));
    expect(prop.status).toBe('RENTED');
  });

  it('should fetch the audit trail history', async () => {
    const res = await agent.get(`/proposals/${proposalId}/history`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(5); // Initial NOVA, plus 4 transitions

    expect(res.body[0].oldStatus).toBe('NONE');
    expect(res.body[0].newStatus).toBe('NOVA');

    expect(res.body[1].oldStatus).toBe('NOVA');
    expect(res.body[1].newStatus).toBe('ANALISE_CREDITO');

    expect(res.body[4].oldStatus).toBe('ASSINADO');
    expect(res.body[4].newStatus).toBe('ATIVO');
  });
});
