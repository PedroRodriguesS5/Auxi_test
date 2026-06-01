import { describe, it, expect } from 'vitest';
import { createProposal, transitionProposal } from '../domain/state-machine.js';
import { Property, Client, Proposal } from '../domain/types.js';

describe('Rental Pipeline State Machine', () => {
  const mockOwnerId = 'owner-123';
  
  const mockClient: Client = {
    id: 'client-123',
    name: 'John Tenant',
    email: 'john@tenant.com',
    createdAt: new Date(),
  };

  const createMockProperty = (status: 'AVAILABLE' | 'IN_NEGOTIATION' | 'RENTED'): Property => ({
    id: 'prop-123',
    ownerId: mockOwnerId,
    code: 'AP1001',
    address: '123 Main St',
    status,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const createMockProposal = (status: Proposal['status']): Proposal => ({
    id: 'prop-proposal-123',
    propertyId: 'prop-123',
    clientId: 'client-123',
    status,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  describe('createProposal', () => {
    it('should successfully create a proposal for an AVAILABLE property', () => {
      const property = createMockProperty('AVAILABLE');
      const result = createProposal(property, mockClient);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.value.proposal.status).toBe('NOVA');
        expect(result.value.property.status).toBe('IN_NEGOTIATION');
        expect(result.value.proposal.clientId).toBe(mockClient.id);
        expect(result.value.proposal.propertyId).toBe(property.id);
      }
    });

    it('should fail to create a proposal for an IN_NEGOTIATION property', () => {
      const property = createMockProperty('IN_NEGOTIATION');
      const result = createProposal(property, mockClient);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain('Property is not available');
      }
    });

    it('should fail to create a proposal for a RENTED property', () => {
      const property = createMockProperty('RENTED');
      const result = createProposal(property, mockClient);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain('Property is not available');
      }
    });
  });

  describe('transitionProposal - Success Path', () => {
    it('should allow NOVA -> ANALISE_CREDITO', () => {
      const proposal = createMockProposal('NOVA');
      const result = transitionProposal(proposal, 'ANALISE_CREDITO');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.value.status).toBe('ANALISE_CREDITO');
      }
    });

    it('should allow ANALISE_CREDITO -> CONTRATO_EMITIDO', () => {
      const proposal = createMockProposal('ANALISE_CREDITO');
      const result = transitionProposal(proposal, 'CONTRATO_EMITIDO');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.value.status).toBe('CONTRATO_EMITIDO');
      }
    });

    it('should allow CONTRATO_EMITIDO -> ASSINADO', () => {
      const proposal = createMockProposal('CONTRATO_EMITIDO');
      const result = transitionProposal(proposal, 'ASSINADO');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.value.status).toBe('ASSINADO');
      }
    });

    it('should allow ASSINADO -> ATIVO', () => {
      const proposal = createMockProposal('ASSINADO');
      const result = transitionProposal(proposal, 'ATIVO');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.value.status).toBe('ATIVO');
      }
    });
  });

  describe('transitionProposal - Rejection / Cancellation Paths', () => {
    const nonFinalStates: Proposal['status'][] = ['NOVA', 'ANALISE_CREDITO', 'CONTRATO_EMITIDO', 'ASSINADO'];

    nonFinalStates.forEach((status) => {
      it(`should allow ${status} -> REPROVADA`, () => {
        const proposal = createMockProposal(status);
        const result = transitionProposal(proposal, 'REPROVADA');
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.value.status).toBe('REPROVADA');
        }
      });

      it(`should allow ${status} -> CANCELADA`, () => {
        const proposal = createMockProposal(status);
        const result = transitionProposal(proposal, 'CANCELADA');
        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.value.status).toBe('CANCELADA');
        }
      });
    });
  });

  describe('transitionProposal - Invalid Transitions', () => {
    it('should prevent skipping steps (NOVA -> ASSINADO)', () => {
      const proposal = createMockProposal('NOVA');
      const result = transitionProposal(proposal, 'ASSINADO');
      expect(result.success).toBe(false);
    });

    it('should prevent skipping steps (ANALISE_CREDITO -> ATIVO)', () => {
      const proposal = createMockProposal('ANALISE_CREDITO');
      const result = transitionProposal(proposal, 'ATIVO');
      expect(result.success).toBe(false);
    });

    it('should prevent transitioning from ATIVO', () => {
      const proposal = createMockProposal('ATIVO');
      const result = transitionProposal(proposal, 'CANCELADA');
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.message).toContain('Cannot transition from a final state');
      }
    });

    it('should prevent transitioning from REPROVADA', () => {
      const proposal = createMockProposal('REPROVADA');
      const result = transitionProposal(proposal, 'NOVA');
      expect(result.success).toBe(false);
    });

    it('should prevent transitioning from CANCELADA', () => {
      const proposal = createMockProposal('CANCELADA');
      const result = transitionProposal(proposal, 'NOVA');
      expect(result.success).toBe(false);
    });
  });
});
