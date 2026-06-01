import { setupAuditListener } from './listeners/audit-listener.js';
import { setupFinancialListener } from './listeners/financial-listener.js';

export function initializeEventListeners() {
  setupAuditListener();
  setupFinancialListener();
  console.log('[Events] Async Event Listeners initialized successfully.');
}
