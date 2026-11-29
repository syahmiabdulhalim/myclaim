export type UserRole = 'CLAIMANT' | 'STAFF' | 'MANAGER';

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
  assignedOfficerId?: string;
  description: string;
  incidentDetails: Record<string, any>;
  status: string;
  estimatedReserve?: number;
  settledAmount?: number;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

export interface InformationRequest {
  id: string;
  claimId: string;
  requestedBy: string;
  question: string;
  response?: string;
  status: 'OPEN' | 'RESPONDED';
  createdAt: string;
  respondedAt?: string;
}

export interface ClaimAuditLog {
  id: string;
  claimId: string;
  action: string;
  performedBy: string;
  fromStatus?: string;
  toStatus?: string;
  notes?: string;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalClaims: number;
  openClaims: number;
  settledClaims: number;
  totalReserve: number;
  totalSettled: number;
  claimsByStatus: Record<string, number>;
  claimsByMarket: Record<string, number>;
}