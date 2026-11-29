import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, ClaimAuditLog, ClaimDocument } from '../../core/models/claim.model';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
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
              <th class="px-4 py-3">SLA / Priority</th>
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
                  <button (click)="viewDocuments(c)" class="px-2.5 py-1 bg-sky-50 text-sky-700 border border-sky-200 rounded text-xs hover:bg-sky-100 cursor-pointer">
                    Docs
                  </button>
                  <button (click)="viewHistory(c)" class="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs hover:bg-slate-200 cursor-pointer">
                    History
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (selectedDocClaim(); as docClaim) {
        <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="font-semibold text-slate-900">Documents & Evidence — {{ docClaim.claimNumber }}</h3>
            <button (click)="selectedDocClaim.set(null)" class="text-xs text-slate-500 hover:text-slate-800 cursor-pointer">Close</button>
          </div>

          <div class="flex flex-wrap items-center gap-3 p-3 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" (change)="onFileSelected($event, docClaim.id)"
              class="text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer" />
            <span class="text-xs text-slate-500">Allowed: PDF, JPG, PNG (max 5MB)</span>
          </div>

          @if (uploadError()) {
            <p class="text-xs text-red-600 font-medium">{{ uploadError() }}</p>
          }

          <div class="space-y-2 text-sm">
            @for (doc of documents(); track doc.id) {
              <div class="p-3 bg-slate-50 rounded border border-slate-100 flex justify-between items-center gap-4">
                <div>
                  <p class="font-medium text-slate-800">{{ doc.fileName }}</p>
                  <p class="text-xs text-slate-500">
                    {{ (doc.fileSize / 1024) | number:'1.0-1' }} KB • Uploaded by {{ doc.uploadedBy }} • {{ doc.uploadedAt | date:'short' }}
                  </p>
                </div>
                <button (click)="downloadFile(doc)"
                  class="px-3 py-1 bg-white text-slate-700 border border-slate-300 rounded text-xs font-medium hover:bg-slate-100 cursor-pointer">
                  Download
                </button>
              </div>
            } @empty {
              <p class="text-slate-500 text-sm">No documents uploaded for this claim yet.</p>
            }
          </div>
        </div>
      }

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
  selectedDocClaim = signal<Claim | null>(null);
  documents = signal<ClaimDocument[]>([]);
  errorMessage = signal<string>('');
  uploadError = signal<string>('');

  ngOnInit() { this.loadClaims(); }

  loadClaims() {
    this.claimService.getClaims().subscribe(data => this.claims.set(data));
  }

  viewHistory(claim: Claim) {
    this.selectedClaimNumber.set(claim.claimNumber);
    this.claimService.getAuditLogs(claim.id).subscribe(data => this.auditLogs.set(data));
  }

  viewDocuments(claim: Claim) {
    this.uploadError.set('');
    this.selectedDocClaim.set(claim);
    this.loadDocuments(claim.id);
  }

  loadDocuments(claimId: string) {
    this.claimService.getDocuments(claimId).subscribe(docs => this.documents.set(docs));
  }

  onFileSelected(event: Event, claimId: string) {
    this.uploadError.set('');
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      this.uploadError.set('Only PDF, JPG, and PNG files are allowed.');
      input.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.uploadError.set('File must be smaller than 5MB.');
      input.value = '';
      return;
    }

    this.claimService.uploadDocument(claimId, file).subscribe({
      next: () => {
        this.loadDocuments(claimId);
        input.value = '';
      },
      error: (err) => {
        this.uploadError.set(err?.error?.message || 'Upload failed. Please try a valid PDF, JPG, or PNG.');
        input.value = '';
      }
    });
  }

  downloadFile(doc: ClaimDocument) {
    this.claimService.downloadDocument(doc.id).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      a.click();
      window.URL.revokeObjectURL(url);
    });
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
}