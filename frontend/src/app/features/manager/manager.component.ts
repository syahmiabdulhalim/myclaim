import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { AnalyticsSummary, Claim, ClaimAuditLog, Market } from '../../core/models/claim.model';

@Component({
  selector: 'app-manager',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h2 class="text-2xl font-bold text-slate-900">Manager Overview — All Claims</h2>
        <div class="flex items-center gap-2">
          <label class="text-sm text-slate-600 font-medium">Filter Market:</label>
          <select [(ngModel)]="selectedMarket" (change)="loadClaims()"
            class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white">
            <option value="">All Markets</option>
            @for (m of markets(); track m.code) {
              <option [value]="m.code">{{ m.name }} ({{ m.code }})</option>
            }
          </select>
        </div>
      </div>

      @if (summary(); as s) {
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Claims</p>
            <p class="text-2xl font-bold text-slate-900 mt-1">{{ s.totalClaims }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Open / In Progress</p>
            <p class="text-2xl font-bold text-blue-600 mt-1">{{ s.openClaims }}</p>
          </div>
          <div class="bg-white border border-red-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-red-600 uppercase">Overdue SLA</p>
            <p class="text-2xl font-bold text-red-600 mt-1">{{ s.overdueClaims }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Reserve (USD)</p>
            <p class="text-2xl font-bold text-amber-600 mt-1">$ {{ s.totalReserveUsd | number:'1.2-2' }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Settled (USD)</p>
            <p class="text-2xl font-bold text-emerald-600 mt-1">$ {{ s.totalSettledUsd | number:'1.2-2' }}</p>
          </div>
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
              <th class="px-4 py-3">SLA / Priority</th>
              <th class="px-4 py-3">Officer</th>
              <th class="px-4 py-3 text-right">Reserve</th>
              <th class="px-4 py-3 text-right">Settled</th>
              <th class="px-4 py-3">Audit</th>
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
                <td class="px-4 py-3">
                  <div class="flex flex-col gap-1 items-start">
                    <span [class]="slaBadge(c).css" class="px-2 py-0.5 rounded-full text-xs">
                      {{ slaBadge(c).label }}
                    </span>
                    <span [class]="priorityClass(c.priority)" class="px-2 py-0.5 rounded text-[10px] uppercase font-semibold">
                      {{ c.priority || 'NORMAL' }}
                    </span>
                  </div>
                </td>
                <td class="px-4 py-3 text-slate-600">{{ c.assignedOfficerId || '-' }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ c.estimatedReserve ? (c.estimatedReserve | number:'1.2-2') : '-' }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ c.settledAmount ? (c.settledAmount | number:'1.2-2') : '-' }}</td>
                <td class="px-4 py-3">
                  <button (click)="viewHistory(c)"
                    class="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs hover:bg-slate-200 cursor-pointer">
                    History
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="px-4 py-6 text-center text-slate-500">No claims found.</td></tr>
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
export class ManagerComponent implements OnInit {
  private claimService = inject(ClaimService);

  markets = signal<Market[]>([]);
  claims = signal<Claim[]>([]);
  auditLogs = signal<ClaimAuditLog[]>([]);
  selectedClaimNumber = signal<string>('');
  selectedMarket = '';
  summary = signal<AnalyticsSummary | null>(null);

  ngOnInit() {
    this.claimService.getAnalyticsSummary().subscribe(data => this.summary.set(data));
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.loadClaims();
  }

  loadClaims() {
    const filters = this.selectedMarket ? { marketCode: this.selectedMarket } : {};
    this.claimService.getClaims(filters).subscribe(data => this.claims.set(data));
  }

  viewHistory(claim: Claim) {
    this.selectedClaimNumber.set(claim.claimNumber);
    this.claimService.getAuditLogs(claim.id).subscribe(data => this.auditLogs.set(data));
  }

  slaBadge(claim: Claim): { label: string; css: string } {
    if (!claim.slaDueAt || claim.status === 'SETTLED' || claim.status === 'REJECTED') {
      return { label: 'Closed', css: 'bg-slate-100 text-slate-500' };
    }
    const diffHours = (new Date(claim.slaDueAt).getTime() - Date.now()) / 36e5;
    if (diffHours < 0) {
      return { label: `OVERDUE (${Math.abs(Math.floor(diffHours))}h)`, css: 'bg-red-100 text-red-700 font-bold' };
    }
    if (diffHours <= 24) {
      return { label: `Due in ${Math.ceil(diffHours)}h`, css: 'bg-amber-100 text-amber-800 font-semibold' };
    }
    return { label: `${Math.ceil(diffHours / 24)}d left`, css: 'bg-emerald-100 text-emerald-700' };
  }

  priorityClass(priority?: string): string {
    if (priority === 'HIGH') return 'bg-red-600 text-white';
    if (priority === 'LOW') return 'bg-slate-200 text-slate-700';
    return 'bg-blue-100 text-blue-800';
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
}