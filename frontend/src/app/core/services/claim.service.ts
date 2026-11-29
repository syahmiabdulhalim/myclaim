import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AnalyticsSummary, Claim, ClaimAuditLog, ClaimDocument, CreateUserRequest, InformationRequest, LineOfBusiness, Market, UserSummary } from '../models/claim.model';
@Injectable({ providedIn: 'root' })
export class ClaimService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  getMarkets(): Observable<Market[]> {
    return this.http.get<Market[]>(`${this.baseUrl}/reference/markets`);
  }

  getLobs(): Observable<LineOfBusiness[]> {
    return this.http.get<LineOfBusiness[]>(`${this.baseUrl}/reference/lobs`);
  }

  getClaims(filters?: { marketCode?: string; status?: string; claimantId?: string }): Observable<Claim[]> {
    let params = new HttpParams();
    if (filters?.marketCode) params = params.set('marketCode', filters.marketCode);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.claimantId) params = params.set('claimantId', filters.claimantId);
    return this.http.get<Claim[]>(`${this.baseUrl}/claims`, { params });
  }

  createClaim(payload: Partial<Claim>): Observable<Claim> {
    return this.http.post<Claim>(`${this.baseUrl}/claims`, payload);
  }

  assignClaim(id: string, officerId: string): Observable<Claim> {
    return this.http.put<Claim>(`${this.baseUrl}/claims/${id}/assign`, { officerId });
  }

  updateClaim(id: string, payload: { status?: string; estimatedReserve?: number; settledAmount?: number }): Observable<Claim> {
    return this.http.put<Claim>(`${this.baseUrl}/claims/${id}`, payload);
  }
  getRfis(claimId: string): Observable<InformationRequest[]> {
    return this.http.get<InformationRequest[]>(`${this.baseUrl}/claims/${claimId}/rfis`);
  }

  createRfi(claimId: string, requestedBy: string, question: string): Observable<InformationRequest> {
    return this.http.post<InformationRequest>(`${this.baseUrl}/claims/${claimId}/rfis`, { requestedBy, question });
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
}