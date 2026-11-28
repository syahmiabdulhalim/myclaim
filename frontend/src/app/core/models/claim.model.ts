export interface Market {
  code: string;
  name: string;
  currencyCode: string;
}

export interface LineOfBusiness {
  code: string;
  displayName: string;
}

export interface Claim {
  id: string;
  claimNumber: string;
  marketCode: string;
  lobCode: string;
  policyNumber: string;
  claimantId: string;
  description: string;
  incidentDetails: Record<string, any>;
  status: string;
  assignedOfficerId?: string;
  estimatedReserve: number;
  settledAmount: number;
  createdAt: string;
}

export type UserRole = 'CLAIMANT' | 'STAFF' | 'MANAGER';