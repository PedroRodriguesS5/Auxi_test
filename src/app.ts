import express, { Request, Response, NextFunction } from 'express';
import { db } from './db/index.js';
import { createOwner } from './infra/db/owner-repository.js';
import { createClient } from './infra/db/client-repository.js';
import { createProperty, findPropertyByIdForUpdate, updatePropertyStatus } from './infra/db/property-repository.js';
import {
  createProposalInTx,
  findProposalById,
  updateProposalStatus,
  getProposalHistory,
} from './infra/db/proposal-repository.js';
import { createProposal, transitionProposal } from './domain/state-machine.js';
import { eventEmitter } from './infra/events/event-emitter.js';
import { initializeEventListeners } from './infra/events/index.js';
import { ProposalStatus } from './domain/types.js';

// Initialize events
initializeEventListeners();

export const app = express();
app.use(express.json());

// Basic health check
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK' });
});

// POST /owners - Create property owner
app.post('/owners', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      res.status(400).json({ error: 'Name and email are required' });
      return;
    }
    const owner = await createOwner(db, name, email);
    res.status(201).json(owner);
  } catch (error) {
    next(error);
  }
});

// POST /clients - Create client/tenant
app.post('/clients', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, email } = req.body;
    if (!name || !email) {
      res.status(400).json({ error: 'Name and email are required' });
      return;
    }
    const client = await createClient(db, name, email);
    res.status(201).json(client);
  } catch (error) {
    next(error);
  }
});

// POST /properties - Create property
app.post('/properties', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { ownerId, code, address } = req.body;
    if (!ownerId || !code || !address) {
      res.status(400).json({ error: 'ownerId, code, and address are required' });
      return;
    }
    const property = await createProperty(db, ownerId, code, address);
    res.status(201).json(property);
  } catch (error) {
    next(error);
  }
});

// POST /proposals - Create rental proposal (concurrency check)
app.post('/proposals', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { propertyId, clientId } = req.body;
    if (!propertyId || !clientId) {
      res.status(400).json({ error: 'propertyId and clientId are required' });
      return;
    }

    // Execute within a database transaction
    const result = await db.transaction(async (tx) => {
      // 1. Lock the property row (Pessimistic write lock)
      const property = await findPropertyByIdForUpdate(tx, propertyId);
      if (!property) {
        throw { status: 404, message: `Property not found: ${propertyId}` };
      }

      // Check client exists (read-only, no lock needed)
      // Since it's inside transaction, it's consistent
      const client = await tx.query.clients.findFirst({
        where: (clients, { eq }) => eq(clients.id, clientId),
      });
      if (!client) {
        throw { status: 404, message: `Client not found: ${clientId}` };
      }

      // 2. Call pure state machine to build proposal and updated property
      const stateMachineResult = createProposal(property, client);
      if (!stateMachineResult.success) {
        throw { status: 409, message: stateMachineResult.error.message };
      }

      const { proposal: newProposal, property: updatedProperty } = stateMachineResult.value;

      // 3. Persist proposal and update property status
      const createdProposal = await createProposalInTx(tx, propertyId, clientId);
      await updatePropertyStatus(tx, propertyId, 'IN_NEGOTIATION', property.version);

      return createdProposal;
    });

    // 4. Emit event outside transaction
    eventEmitter.emitEvent('proposal.created', {
      proposalId: result.id,
      propertyId: result.propertyId,
      clientId: result.clientId,
    });

    // Initial audit log
    eventEmitter.emitEvent('proposal.statusChanged', {
      proposalId: result.id,
      oldStatus: 'NONE',
      newStatus: 'NOVA',
      changedBy: 'SYSTEM',
    });

    res.status(201).json(result);
  } catch (error: any) {
    if (error.status) {
      res.status(error.status).json({ error: error.message });
    } else {
      next(error);
    }
  }
});

// PATCH /proposals/:id/status - Update proposal status
app.patch('/proposals/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { status: targetStatus, changedBy } = req.body;

    if (!targetStatus) {
      res.status(400).json({ error: 'status is required' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      // 1. Lock the proposal row
      const proposal = await tx.query.proposals.findFirst({
        where: (proposals, { eq }) => eq(proposals.id, id),
        for: 'update',
      });

      if (!proposal) {
        throw { status: 404, message: `Proposal not found: ${id}` };
      }

      // 2. Transition state in pure domain function
      const transitionResult = transitionProposal(
        {
          id: proposal.id,
          propertyId: proposal.propertyId,
          clientId: proposal.clientId,
          status: proposal.status as ProposalStatus,
          version: proposal.version,
          createdAt: proposal.createdAt,
          updatedAt: proposal.updatedAt,
        },
        targetStatus as ProposalStatus
      );

      if (!transitionResult.success) {
        throw { status: 400, message: transitionResult.error.message };
      }

      const nextProposal = transitionResult.value;

      // 3. Update proposal status in DB (using optimistic/transactional locks)
      const updatedProposal = await updateProposalStatus(tx, id, targetStatus, proposal.version);

      // Lock and update property status based on proposal status
      const property = await findPropertyByIdForUpdate(tx, proposal.propertyId);
      if (!property) {
        throw { status: 404, message: 'Associated property not found' };
      }

      if (targetStatus === 'ATIVO') {
        await updatePropertyStatus(tx, property.id, 'RENTED', property.version);
      } else if (targetStatus === 'REPROVADA' || targetStatus === 'CANCELADA') {
        await updatePropertyStatus(tx, property.id, 'AVAILABLE', property.version);
      }

      return {
        proposal: updatedProposal,
        oldStatus: proposal.status,
        newStatus: targetStatus,
        propertyId: property.id,
        clientId: proposal.clientId,
      };
    });

    // 4. Emit event outside transaction
    eventEmitter.emitEvent('proposal.statusChanged', {
      proposalId: result.proposal.id,
      oldStatus: result.oldStatus,
      newStatus: result.newStatus,
      changedBy: changedBy || 'USER',
    });

    if (result.newStatus === 'ATIVO') {
      eventEmitter.emitEvent('proposal.activated', {
        proposalId: result.proposal.id,
        propertyId: result.propertyId,
        clientId: result.clientId,
      });
    }

    res.status(200).json(result.proposal);
  } catch (error: any) {
    if (error.status) {
      res.status(error.status).json({ error: error.message });
    } else {
      next(error);
    }
  }
});

// GET /proposals/:id/history - Get audit trail history
app.get('/proposals/:id/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const history = await getProposalHistory(db, id);
    res.status(200).json(history);
  } catch (error) {
    next(error);
  }
});

// Global Error Handler
app.use((error: any, req: Request, res: Response, next: NextFunction) => {
  console.error('[Global Error]', error);
  res.status(500).json({ error: 'Internal Server Error', details: error.message || error });
});
