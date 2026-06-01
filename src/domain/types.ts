export interface Owner {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}

export type PropertyStatus = 'AVAILABLE' | 'IN_NEGOTIATION' | 'RENTED';

export interface Property {
  id: string;
  ownerId: string;
  code: string;
  address: string;
  status: PropertyStatus;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ProposalStatus =
  | 'NOVA'
  | 'ANALISE_CREDITO'
  | 'CONTRATO_EMITIDO'
  | 'ASSINADO'
  | 'ATIVO'
  | 'REPROVADA'
  | 'CANCELADA';

export interface Proposal {
  id: string;
  propertyId: string;
  clientId: string;
  status: ProposalStatus;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
