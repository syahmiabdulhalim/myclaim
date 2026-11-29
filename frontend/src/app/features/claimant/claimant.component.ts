import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, ClaimDocument, InformationRequest, LineOfBusiness, Market } from '../../core/models/claim.model';

@Component({
  selector: 'app-claimant',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="space-y-8">
      <div class="bg-white border border-slate-200 rounded-lg p-6 shadow-sm max-w-xl">
        <h2 class="text-xl font-bold text-slate-900 mb-4">Submit New Claim</h2>

        @if (errorMessage()) {
          <div class="p-3 mb-4 bg-red-50 border border-red-300 text-red-800 rounded-md text-sm flex justify-between">
            <span>{{ errorMessage() }}</span>
            <button (click)="errorMessage.set('')" class="font-bold cursor-pointer">✕</button>
          </div>
        }

        <form (ngSubmit)="submit()" class="space-y-3">
          <div class="grid grid-cols-2 gap-3">
            <select [(ngModel)]="form.marketCode" name="marketCode" required
              class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white">
              <option value="">-- Select Market --</option>
              @for (m of markets(); track m.code) {
                <option [value]="m.code">{{ m.name }} ({{ m.currencyCode }})</option>
              }
            </select>

            <select [(ngModel)]="form.lobCode" name="lobCode" (change)="onLobChange()" required
              class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white">
              <option value="">-- Select LOB --</option>
              @for (l of lobs(); track l.code) {
                <option [value]="l.code">{{ l.displayName }}</option>
              }
            </select>
          </div>

          <input [(ngModel)]="form.policyNumber" name="policyNumber" placeholder="Policy Number (e.g. POL-MY-1001)" required
            class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />

          <textarea [(ngModel)]="form.description" name="description" placeholder="Incident description" rows="3" required
            class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"></textarea>

          @if (form.lobCode === 'MOTOR') {
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
              <p class="text-xs font-semibold uppercase text-slate-600">Motor Incident Details</p>
              <input [(ngModel)]="incidentDetails.plateNumber" name="plateNumber" placeholder="Vehicle Plate Number (e.g. VAB 1234)" required
                class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white" />
              <input [(ngModel)]="incidentDetails.workshop" name="workshop" placeholder="Preferred Workshop"
                class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white" />
            </div>
          }

          @if (form.lobCode === 'PROPERTY') {
            <div class="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2.5">
              <p class="text-xs font-semibold uppercase text-slate-600">Property Incident Details</p>
              <input [(ngModel)]="incidentDetails.propertyAddress" name="propertyAddress" placeholder="Property Address" required
                class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white" />
              <input [(ngModel)]="incidentDetails.damageType" name="damageType" placeholder="Damage Type (e.g. Fire, Flood, Theft)" required
                class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white" />
            </div>
          }

          <button type="submit"
            class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md text-sm transition cursor-pointer">
            Submit Claim
          </button>
        </form>
      </div>

      <div class="space-y-3">
        <h3 class="text-lg font-bold text-slate-900">My Submitted Claims</h3>
        <div class="overflow-x-auto bg-white border border-slate-200 rounded-lg shadow-sm">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
              <tr>
                <th class="px-4 py-3">Claim #</th>
                <th class="px-4 py-3">Market</th>
                <th class="px-4 py-3">LOB</th>
                <th class="px-4 py-3">Policy</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @for (c of myClaims(); track c.id) {
                <tr class="hover:bg-slate-50">
                  <td class="px-4 py-3 font-medium text-slate-900">{{ c.claimNumber }}</td>
                  <td class="px-4 py-3">{{ c.marketCode }}</td>
                  <td class="px-4 py-3">{{ c.lobCode }}</td>
                  <td class="px-4 py-3 text-slate-600">{{ c.policyNumber }}</td>
                  <td class="px-4 py-3">
                    <span [class]="badgeClass(c.status)" class="px-2.5 py-0.5 rounded-full text-xs font-semibold">
                      {{ c.status }}
                    </span>
                  </td>
                  <td class="px-4 py-3 flex flex-wrap gap-1.5">
                    @if (c.status === 'PENDING_INFO') {
                      <button (click)="openRfi(c.id)"
                        class="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-medium cursor-pointer">
                        Reply Info Request
                      </button>
                    }
                    <button (click)="viewDocuments(c)"
                      class="px-2.5 py-1 bg-sky-50 text-sky-700 border border-sky-200 rounded text-xs font-medium hover:bg-sky-100 cursor-pointer">
                      Docs
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="px-4 py-6 text-center text-slate-500">No claims submitted yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (selectedDocClaim(); as docClaim) {
        <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="font-semibold text-slate-900">Evidence & Documents — {{ docClaim.claimNumber }}</h3>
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

      @if (activeRfis().length > 0) {
        <div class="p-5 bg-amber-50 border border-amber-300 rounded-lg space-y-3">
          <h4 class="font-bold text-amber-900">Pending Information Requests</h4>
          @for (rfi of activeRfis(); track rfi.id) {
            <div class="p-3 bg-white rounded border border-amber-200 space-y-2 text-sm">
              <p><strong class="text-slate-800">Question ({{ rfi.requestedBy }}):</strong> {{ rfi.question }}</p>
              @if (rfi.status === 'OPEN') {
                <div class="flex gap-2">
                  <input [(ngModel)]="rfiReplies[rfi.id]" [name]="'reply-' + rfi.id" placeholder="Type your response..."
                    class="flex-1 px-3 py-1.5 border border-slate-300 rounded-md text-sm" />
                  <button (click)="sendReply(rfi.id)"
                    class="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold cursor-pointer">
                    Send Reply
                  </button>
                </div>
              } @else {
                <p class="text-emerald-700"><strong>Your Reply:</strong> {{ rfi.response }}</p>
              }
            </div>
          }
        </div>
      }
    </div>
  `
})
export class ClaimantComponent implements OnInit {
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);

  markets = signal<Market[]>([]);
  lobs = signal<LineOfBusiness[]>([]);
  myClaims = signal<Claim[]>([]);
  activeRfis = signal<InformationRequest[]>([]);
  selectedDocClaim = signal<Claim | null>(null);
  documents = signal<ClaimDocument[]>([]);
  errorMessage = signal<string>('');
  uploadError = signal<string>('');
  rfiReplies: Record<string, string> = {};

  form = { marketCode: '', lobCode: '', policyNumber: '', description: '' };
  incidentDetails: any = {};

  ngOnInit() {
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.claimService.getLobs().subscribe(data => this.lobs.set(data));
    this.loadMyClaims();
  }

  onLobChange() {
    this.incidentDetails = {};
  }

  loadMyClaims() {
    this.claimService.getClaims({ claimantId: this.roleService.currentUserId() })
      .subscribe(data => this.myClaims.set(data));
  }

  submit() {
    this.errorMessage.set('');
    this.claimService.createClaim({
      ...this.form,
      claimantId: this.roleService.currentUserId(),
      incidentDetails: this.incidentDetails
    }).subscribe({
      next: () => {
        this.form = { marketCode: '', lobCode: '', policyNumber: '', description: '' };
        this.incidentDetails = {};
        this.loadMyClaims();
      },
      error: err => {
        const details = err?.error?.details ? ' — ' + JSON.stringify(err.error.details) : '';
        this.errorMessage.set((err?.error?.message || 'Failed to submit claim.') + details);
      }
    });
  }

  openRfi(claimId: string) {
    this.claimService.getRfis(claimId).subscribe(data => this.activeRfis.set(data));
  }

  sendReply(rfiId: string) {
    const reply = this.rfiReplies[rfiId]?.trim();
    if (!reply) return;
    this.claimService.respondRfi(rfiId, reply).subscribe(() => {
      this.activeRfis.set([]);
      this.loadMyClaims();
    });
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