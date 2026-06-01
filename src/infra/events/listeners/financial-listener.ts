import { eventEmitter } from '../event-emitter.js';

export function setupFinancialListener() {
  eventEmitter.onEvent('proposal.activated', async (payload) => {
    try {
      console.log(`[Event-Driven EDA] Triggering integration with Condominium Financial System...`);
      console.log(`[Financial System mock request] POST /integration/financial`);
      console.log(JSON.stringify({
        event: 'PROPOSAL_ACTIVATED',
        timestamp: new Date().toISOString(),
        payload: {
          proposalId: payload.proposalId,
          propertyId: payload.propertyId,
          clientId: payload.clientId,
          status: 'ACTIVE'
        }
      }, null, 2));
      console.log(`[Financial System mock response] 200 OK - Notification processed successfully.`);
    } catch (error) {
      console.error(`[Financial System] Failed to trigger integration for proposal ${payload.proposalId}:`, error);
    }
  });
}
