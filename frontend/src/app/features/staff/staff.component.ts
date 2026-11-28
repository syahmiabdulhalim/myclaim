import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, ClaimAuditLog } from '../../core/models/claim.model';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <h2 class="text-2xl font-bold text-slate-900">Staff Workbench — Claims Queue</h2>
        <button (click)="loadClaims()" class="px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-md border border-slate-300 cursor-pointer">
          Refresh
        </button>
      </div>

      @if (errorMessage()) {
        <div class="p-3 bg-red-50 border border-red-300 text-red-800 rounded-lg flex justify-between items-center text-sm">
          <span>{{ errorMessage() }}</span>
          <button (click)="errorMessage.set('')" class="font-bold px-2 cursor-pointer">✕</button>
        </div>
      }

      <div class="overflow-x-auto bg-white border border-slate-200 rounded-lg shadow-sm">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th class="px-4 py-3">Claim #</th>
              <th class="px-4 py-3">Market</th>
              <th class="px-4 py-3">LOB</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Officer</th>
              <th class="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @for (c of claims(); track c.id) {
              <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">{{ c.claimNumber }}</td>
                <td class="px-4 py-3">{{ c.marketCode }}</td>
                <td class="px-4 py-3">{{ c.lobCode }}</td>
                <td class="px-4 py-3">
                  <span [class]="badgeClass(c.status)" class="px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    {{ c.status }}
                  </span>
                </td>
                <td class="px-4 py-3 text-slate-600">{{ c.assignedOfficerId || '-' }}</td>
                <td class="px-4 py-3 flex flex-wrap gap-1.5">
                  @if (c.status === 'SUBMITTED') {
                    <button (click)="pickUp(c.id)" class="px-2.5 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700 cursor-pointer">Pick Up</button>
                  }
                  @if (c.status === 'ASSIGNED') {
                    <button (click)="transition(c.id, 'IN_REVIEW')" class="px-2.5 py-1 bg-indigo-600 text-white rounded text-xs hover:bg-indigo-700 cursor-pointer">Start Review</button>
                    <button (click)="transition(c.id, 'REJECTED')" class="px-2.5 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 cursor-pointer">Reject</button>
                  }
                  @if (c.status === 'IN_REVIEW') {
                    <button (click)="requestInfo(c.id)" class="px-2.5 py-1 bg-amber-600 text-white rounded text-xs hover:bg-amber-700 cursor-pointer">Request Info</button>
                    <button (click)="approve(c.id)" class="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs hover:bg-emerald-700 cursor-pointer">Approve</button>
                    <button (click)="transition(c.id, 'REJECTED')" class="px-2.5 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 cursor-pointer">Reject</button>
                  }
                  @if (c.status === 'APPROVED') {
                    <button (click)="transition(c.id, 'SETTLED')" class="px-2.5 py-1 bg-slate-800 text-white rounded text-xs hover:bg-slate-900 cursor-pointer">Settle</button>
                  }
                  <button (click)="viewHistory(c)" class="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs hover:bg-slate-200 cursor-pointer">
                    History
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (selectedClaimNumber()) {
        <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold text-slate-900">Audit Trail — {{ selectedClaimNumber() }}</h3>
            <button (click)="selectedClaimNumber.set('')" class="text-xs text-slate-500 hover:text-slate-800 cursor-pointer">Close</button>
          </div>
          <div class="space-y-2 text-sm">
            @for (log of auditLogs(); track log.id) {
              <div class="p-3 bg-slate-50 rounded border border-slate-100 flex justify-between items-start">
                <div>
                  <span class="font-semibold text-slate-800">{{ log.action }}</span>
                  <span class="text-slate-500"> by {{ log.performedBy }}</span>
                  @if (log.fromStatus || log.toStatus) {
                    <span class="ml-2 text-xs text-blue-700">({{ log.fromStatus || 'NEW' }} → {{ log.toStatus }})</span>
                  }
                  @if (log.notes) {
                    <p class="text-slate-600 mt-0.5">{{ log.notes }}</p>
                  }
                </div>
                <span class="text-xs text-slate-400">{{ log.createdAt | date:'short' }}</span>
              </div>
            } @empty {
              <p class="text-slate-500">No audit entries yet.</p>
            }
          </div>
        </div>
      }
    </div>
  `
})
export class StaffComponent implements OnInit {
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);

  claims = signal<Claim[]>([]);
  auditLogs = signal<ClaimAuditLog[]>([]);
  selectedClaimNumber = signal<string>('');
  errorMessage = signal<string>('');

  ngOnInit() { this.loadClaims(); }

  loadClaims() {
    this.claimService.getClaims().subscribe(data => this.claims.set(data));
  }

  viewHistory(claim: Claim) {
    this.selectedClaimNumber.set(claim.claimNumber);
    this.claimService.getAuditLogs(claim.id).subscribe(data => this.auditLogs.set(data));
  }

  badgeClass(status: string): string {
    const map: Record<string, string> = {
      SUBMITTED: 'bg-slate-100 text-slate-700',
      ASSIGNED: 'bg-blue-100 text-blue-800',
      IN_REVIEW: 'bg-indigo-100 text-indigo-800',
      PENDING_INFO: 'bg-amber-100 text-amber-800',
      APPROVED: 'bg-emerald-100 text-emerald-800',
      REJECTED: 'bg-red-100 text-red-800',
      SETTLED: 'bg-slate-800 text-white'
    };
    return map[status] || 'bg-slate-100 text-slate-700';
  }

  pickUp(id: string) {
    this.errorMessage.set('');
    this.claimService.assignClaim(id, this.roleService.currentUserId()).subscribe({
      next: () => this.loadClaims(),
      error: err => this.handleError(err)
    });
  }

  transition(id: string, status: string) {
    this.errorMessage.set('');
    this.claimService.updateClaim(id, { status }).subscribe({
      next: () => this.loadClaims(),
      error: err => this.handleError(err)
    });
  }

  approve(id: string) {
    this.errorMessage.set('');
    this.claimService.updateClaim(id, { status: 'APPROVED', estimatedReserve: 1500, settledAmount: 1500 }).subscribe({
      next: () => this.loadClaims(),
      error: err => this.handleError(err)
    });
  }

  requestInfo(claimId: string) {
    const question = prompt('Enter information needed from claimant:');
    if (!question?.trim()) return;
    this.errorMessage.set('');
    this.claimService.createRfi(claimId, this.roleService.currentUserId(), question.trim()).subscribe({
      next: () => this.loadClaims(),
      error: err => this.handleError(err)
    });
  }

  private handleError(err: any) {
    this.errorMessage.set(err?.error?.message || 'Action failed. Please refresh and try again.');
    this.loadClaims();
  }
}