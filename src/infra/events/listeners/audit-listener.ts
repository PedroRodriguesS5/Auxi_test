import { eventEmitter } from '../event-emitter.js';
import { db } from '../../../db/index.js';
import { createAuditTrailEntry } from '../../db/proposal-repository.js';

export function setupAuditListener() {
  eventEmitter.onEvent('proposal.statusChanged', async (payload) => {
    try {
      await createAuditTrailEntry(
        db,
        payload.proposalId,
        payload.oldStatus,
        payload.newStatus,
        payload.changedBy
      );
      console.log(`[Audit Trail] Logged status change for Proposal ${payload.proposalId}: ${payload.oldStatus} -> ${payload.newStatus}`);
    } catch (error) {
      console.error(`[Audit Trail] Failed to log status change for Proposal ${payload.proposalId}:`, error);
    }
  });
}
