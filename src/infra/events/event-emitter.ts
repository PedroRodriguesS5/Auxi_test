import { EventEmitter } from 'events';

export type AppEvents = {
  'proposal.created': { proposalId: string; propertyId: string; clientId: string };
  'proposal.statusChanged': { proposalId: string; oldStatus: string; newStatus: string; changedBy: string };
  'proposal.activated': { proposalId: string; propertyId: string; clientId: string };
};

class AppEventEmitter extends EventEmitter {
  emitEvent<K extends keyof AppEvents>(event: K, payload: AppEvents[K]): boolean {
    return this.emit(event, payload);
  }

  onEvent<K extends keyof AppEvents>(event: K, listener: (payload: AppEvents[K]) => void): this {
    return this.on(event, listener);
  }
}

export const eventEmitter = new AppEventEmitter();
export type AppEventEmitterType = typeof eventEmitter;
