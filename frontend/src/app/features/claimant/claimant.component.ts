import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, InformationRequest, LineOfBusiness, Market } from '../../core/models/claim.model';

@Component({
  selector: 'app-claimant',
  standalone: true,
  imports: [FormsModule],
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
                  <td class="px-4 py-3">
                    @if (c.status === 'PENDING_INFO') {
                      <button (click)="openRfi(c.id)"
                        class="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-medium cursor-pointer">
                        Reply Info Request
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="px-4 py-6 text-center text-slate-500">No claims submitted yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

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
  errorMessage = signal<string>('');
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