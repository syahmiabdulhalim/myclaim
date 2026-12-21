import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsSummary, Claim, ClaimAuditLog, ClaimTransaction, ClaimDocument, CreateUserRequest, InformationRequest, LineOfBusiness, Market, PublicClaimStatus, QueuePage, UserSummary } from '../models/claim.model';
@Injectable({ providedIn: 'root' })
export class ClaimService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  /** mine: only the markets the caller works in (for pickers); otherwise every active market. */
  getMarkets(mine = false): Observable<Market[]> {
    return this.http.get<Market[]>(`${this.baseUrl}/reference/markets`, { params: { mine } });
  }

  getLobs(): Observable<LineOfBusiness[]> {
    return this.http.get<LineOfBusiness[]>(`${this.baseUrl}/reference/lobs`);
  }

  /** One page of claims, every status. A claimant gets only their own, whatever they ask for. */
  getClaims(filters: { marketCode?: string; status?: string; sort?: 'sla' | 'triage' | 'newest'; page?: number; size?: number } = {}): Observable<QueuePage> {
    let params = new HttpParams().set('page', filters.page ?? 0).set('size', filters.size ?? 25);
    if (filters.marketCode) params = params.set('marketCode', filters.marketCode);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.sort) params = params.set('sort', filters.sort);
    return this.http.get<QueuePage>(`${this.baseUrl}/claims`, { params });
  }

  getClaim(id: string): Observable<Claim> {
    return this.http.get<Claim>(`${this.baseUrl}/claims/${id}`);
  }

  createClaim(payload: Partial<Claim>): Observable<Claim> {
    return this.http.post<Claim>(`${this.baseUrl}/claims`, payload);
  }

  assignClaim(id: string, officerId: string): Observable<Claim> {
    return this.http.put<Claim>(`${this.baseUrl}/claims/${id}/assign`, { officerId });
  }

  updateClaim(id: string, payload: { status: string }): Observable<Claim> {
    return this.http.put<Claim>(`${this.baseUrl}/claims/${id}`, payload);
  }
  getTransactions(claimId: string): Observable<ClaimTransaction[]> {
    return this.http.get<ClaimTransaction[]>(`${this.baseUrl}/claims/${claimId}/transactions`);
  }

  postTransaction(claimId: string, entry: { type: 'RESERVE' | 'PAYMENT'; amount: number; note?: string; idempotencyKey: string }): Observable<ClaimTransaction> {
    return this.http.post<ClaimTransaction>(`${this.baseUrl}/claims/${claimId}/transactions`, entry);
  }

  getRfis(claimId: string): Observable<InformationRequest[]> {
    return this.http.get<InformationRequest[]>(`${this.baseUrl}/claims/${claimId}/rfis`);
  }

  createRfi(claimId: string, question: string): Observable<InformationRequest> {
    return this.http.post<InformationRequest>(`${this.baseUrl}/claims/${claimId}/rfis`, { question });
  }

  respondRfi(rfiId: string, response: string): Observable<InformationRequest> {
    return this.http.put<InformationRequest>(`${this.baseUrl}/claims/rfis/${rfiId}/respond`, { response });
  }
  getAuditLogs(claimId: string): Observable<ClaimAuditLog[]> {
    return this.http.get<ClaimAuditLog[]>(`${this.baseUrl}/claims/${claimId}/audit`);
  }
  getAnalyticsSummary(): Observable<AnalyticsSummary> {
    return this.http.get<AnalyticsSummary>(`${this.baseUrl}/analytics/summary`);
  }

  /** A "claim" event each time a claim in the manager's markets changes. Session cookies go with it. */
  dashboardEvents(): EventSource {
    return new EventSource(`${this.baseUrl}/analytics/stream`, { withCredentials: true });
  }
  uploadDocument(claimId: string, file: File): Observable<ClaimDocument> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ClaimDocument>(`${this.baseUrl}/claims/${claimId}/documents`, formData);
  }

  getDocuments(claimId: string): Observable<ClaimDocument[]> {
    return this.http.get<ClaimDocument[]>(`${this.baseUrl}/claims/${claimId}/documents`);
  }

  downloadDocument(docId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/documents/${docId}/download`, { responseType: 'blob' });
  }
  getUsers(): Observable<UserSummary[]> {
    return this.http.get<UserSummary[]>(`${this.baseUrl}/users`);
  }
  createUser(payload: CreateUserRequest): Observable<UserSummary> {
    return this.http.post<UserSummary>(`${this.baseUrl}/users`, payload);
  }
  toggleUserEnabled(id: string): Observable<UserSummary> {
    return this.http.patch<UserSummary>(`${this.baseUrl}/users/${id}/toggle-enabled`, {});
  }

  setUserMarkets(id: string, marketCodes: string[]): Observable<UserSummary> {
    return this.http.put<UserSummary>(`${this.baseUrl}/users/${id}/markets`, { marketCodes });
  }
  checkStatus(claimNumber: string, policyNumber: string): Observable<PublicClaimStatus> {
    return this.http.post<PublicClaimStatus>(`${this.baseUrl}/public/claim-status`, { claimNumber, policyNumber });
  }
  getQueue(params: Record<string, string>): Observable<QueuePage> {
    return this.http.get<QueuePage>(`${this.baseUrl}/claims/queue`, { params });
  }
}
