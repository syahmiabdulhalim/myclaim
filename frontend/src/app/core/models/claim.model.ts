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
  incidentDate?: string | null;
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
  slaDueAt?: string | null;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  triageScore?: number;
  triageReasons?: string[];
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

export interface Market {
  code: string;
  name: string;
  currencyCode: string;
  fxRateToUsd: number;
}

export interface ClaimDocument {
  id: string;
  claimId: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface AnalyticsSummary {
  totalClaims: number;
  openClaims: number;
  settledClaims: number;
  overdueClaims: number;
  totalReserveUsd: number;
  totalSettledUsd: number;
  claimsByStatus: Record<string, number>;
  claimsByMarket: Record<string, number>;
}

export interface UserSummary {
  id: string;
  username: string;
  role: 'CLAIMANT' | 'STAFF' | 'MANAGER';
  fullName: string;
  email: string | null;
  enabled: boolean;
  createdAt: string;
  /** Markets a staff member or manager works in; empty = every market. */
  marketCodes: string[];
}

export interface CreateUserRequest {
  username: string;
  password: string;
  role: 'CLAIMANT' | 'STAFF' | 'MANAGER';
  fullName: string;
  email?: string;
  marketCodes: string[];
}
export interface ClaimTransaction {
  id: string;
  claimId: string;
  type: 'RESERVE' | 'PAYMENT';
  amount: number;
  note?: string | null;
  createdBy: string;
  createdAt: string;
}

/** Display form of a status or priority code: IN_REVIEW becomes "In review". */
export function codeLabel(code?: string | null): string {
  if (!code) return '';
  const words = code.toLowerCase().split('_');
  return words.join(' ').replace(/^./, c => c.toUpperCase());
}

/** Tag classes and labels shared by every screen that shows a claim. */
export function statusTag(status: string): string {
  const map: Record<string, string> = {
    PENDING_INFO: 'tag tag-warn', APPROVED: 'tag tag-good', REJECTED: 'tag tag-bad', SETTLED: 'tag tag-strong'
  };
  return map[status] || 'tag';
}

export function slaTag(claim: Claim): { label: string; css: string } {
  if (claim.status === 'PENDING_INFO') {
    return { label: 'Paused', css: 'tag tag-quiet' }; // clock stops while the claimant answers
  }
  if (!claim.slaDueAt || claim.status === 'SETTLED' || claim.status === 'REJECTED') {
    return { label: 'Closed', css: 'tag tag-quiet' };
  }
  const hours = (new Date(claim.slaDueAt).getTime() - Date.now()) / 36e5;
  if (hours < 0) return { label: `Overdue ${Math.abs(Math.floor(hours))}h`, css: 'tag tag-alert' };
  if (hours <= 24) return { label: `Due in ${Math.ceil(hours)}h`, css: 'tag tag-warn' };
  return { label: `${Math.ceil(hours / 24)}d left`, css: 'tag' };
}

export function priorityTag(priority?: string): string {
  return priority === 'HIGH' ? 'tag tag-alert' : 'tag tag-quiet';
}

/** The main path a claim walks; Pending info and Rejected are side states shown against it. */
export const CLAIM_PATH = ['SUBMITTED', 'ASSIGNED', 'IN_REVIEW', 'APPROVED', 'SETTLED'] as const;

/** What anyone may see about a claim, given its claim number and policy number. */
export interface PublicClaimStatus {
  claimNumber: string;
  status: string;
  marketCode: string;
  lobCode: string;
  submittedOn: string;
  updatedAt: string;
}

/** One page of the staff queue, as GET /claims/queue returns it. */
export interface QueuePage {
  items: Claim[];
  total: number;
  page: number;
  size: number;
}
