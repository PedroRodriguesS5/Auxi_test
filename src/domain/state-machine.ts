import { Property, Client, Proposal, ProposalStatus } from './types.js';

export type Result<T, E = Error> =
  | { success: true; value: T }
  | { success: false; error: E };

/**
 * Initiates a new proposal for a property.
 * The property must be in 'AVAILABLE' status.
 * If successful, returns the new proposal and the property updated to 'IN_NEGOTIATION'.
 */
export function createProposal(
  property: Property,
  client: Client
): Result<{ proposal: Proposal; property: Property }> {
  if (property.status !== 'AVAILABLE') {
    return {
      success: false,
      error: new Error(`Property is not available for new proposals. Current status: ${property.status}`),
    };
  }

  const updatedProperty: Property = {
    ...property,
    status: 'IN_NEGOTIATION',
    updatedAt: new Date(),
  };

  const newProposal: Proposal = {
    id: crypto.randomUUID(),
    propertyId: property.id,
    clientId: client.id,
    status: 'NOVA',
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  return {
    success: true,
    value: {
      proposal: newProposal,
      property: updatedProperty,
    },
  };
}

/**
 * Transitions a proposal to a new status following strict sequence validation.
 * NOVA -> ANALISE_CREDITO -> CONTRATO_EMITIDO -> ASSINADO -> ATIVO
 * At any point before ATIVO, the proposal can transition to REPROVADA or CANCELADA.
 */
export function transitionProposal(
  proposal: Proposal,
  nextStatus: ProposalStatus
): Result<Proposal> {
  const currentStatus = proposal.status;

  if (currentStatus === 'ATIVO' || currentStatus === 'REPROVADA' || currentStatus === 'CANCELADA') {
    return {
      success: false,
      error: new Error(`Cannot transition from a final state: ${currentStatus}`),
    };
  }

  if (currentStatus === nextStatus) {
    return {
      success: true,
      value: proposal,
    };
  }

  // Allowed transitions map
  const allowedTransitions: Record<ProposalStatus, ProposalStatus[]> = {
    NOVA: ['ANALISE_CREDITO', 'REPROVADA', 'CANCELADA'],
    ANALISE_CREDITO: ['CONTRATO_EMITIDO', 'REPROVADA', 'CANCELADA'],
    CONTRATO_EMITIDO: ['ASSINADO', 'REPROVADA', 'CANCELADA'],
    ASSINADO: ['ATIVO', 'REPROVADA', 'CANCELADA'],
    ATIVO: [],
    REPROVADA: [],
    CANCELADA: [],
  };

  const validTargets = allowedTransitions[currentStatus] || [];
  if (!validTargets.includes(nextStatus)) {
    return {
      success: false,
      error: new Error(`Invalid status transition: ${currentStatus} -> ${nextStatus}`),
    };
  }

  const updatedProposal: Proposal = {
    ...proposal,
    status: nextStatus,
    updatedAt: new Date(),
  };

  return {
    success: true,
    value: updatedProposal,
  };
}
