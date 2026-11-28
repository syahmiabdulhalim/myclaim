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
    <h2>Claimant Portal — Submit New Claim</h2>
    <form (ngSubmit)="submit()" style="display:grid; gap:10px; max-width:520px; margin-bottom:24px;">
      <select [(ngModel)]="form.marketCode" name="marketCode" required>
        <option value="">-- Select Market --</option>
        @for (m of markets(); track m.code) {
          <option [value]="m.code">{{ m.name }} ({{ m.currencyCode }})</option>
        }
      </select>

      <select [(ngModel)]="form.lobCode" name="lobCode" (change)="onLobChange()" required>
        <option value="">-- Select Line of Business --</option>
        @for (l of lobs(); track l.code) {
          <option [value]="l.code">{{ l.displayName }}</option>
        }
      </select>

      <input [(ngModel)]="form.policyNumber" name="policyNumber" placeholder="Policy Number (e.g. POL-MY-1001)" required />
      <textarea [(ngModel)]="form.description" name="description" placeholder="Incident description" rows="3" required></textarea>

      <!-- Medan Dinamik JSONB ikut LOB -->
      @if (form.lobCode === 'MOTOR') {
        <div style="padding:12px; background:#f1f5f9; border-radius:6px; display:grid; gap:8px;">
          <strong>Motor Incident Details</strong>
          <input [(ngModel)]="incidentDetails.plateNumber" name="plateNumber" placeholder="Vehicle Plate Number (e.g. VAB 1234)" required />
          <input [(ngModel)]="incidentDetails.workshop" name="workshop" placeholder="Preferred Workshop" />
        </div>
      }

      @if (form.lobCode === 'PROPERTY') {
        <div style="padding:12px; background:#f1f5f9; border-radius:6px; display:grid; gap:8px;">
          <strong>Property Incident Details</strong>
          <input [(ngModel)]="incidentDetails.propertyAddress" name="propertyAddress" placeholder="Property Address" required />
          <input [(ngModel)]="incidentDetails.damageType" name="damageType" placeholder="Damage Type (e.g. Fire, Flood, Theft)" required />
        </div>
      }

      <button type="submit" style="padding:8px; background:#2563eb; color:#fff; border:none; border-radius:6px; cursor:pointer;">
        Submit Claim
      </button>
    </form>

    <h3>My Submitted Claims</h3>
    <table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse;">
      <tr><th>Claim #</th><th>Market</th><th>LOB</th><th>Policy</th><th>Status</th><th>Action</th></tr>
      @for (c of myClaims(); track c.id) {
        <tr>
          <td>{{ c.claimNumber }}</td>
          <td>{{ c.marketCode }}</td>
          <td>{{ c.lobCode }}</td>
          <td>{{ c.policyNumber }}</td>
          <td><strong>{{ c.status }}</strong></td>
          <td>
            @if (c.status === 'PENDING_INFO') {
              <button (click)="openRfi(c.id)" style="background:#d97706; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer;">
                Reply Info Request
              </button>
            }
          </td>
        </tr>
      }
    </table>

    @if (activeRfis().length > 0) {
      <div style="margin-top:20px; padding:16px; border:1px solid #f59e0b; background:#fffbeb; border-radius:6px;">
        <h4>Pending Information Requests</h4>
        @for (rfi of activeRfis(); track rfi.id) {
          <div style="margin-bottom:12px;">
            <p><strong>Question ({{ rfi.requestedBy }}):</strong> {{ rfi.question }}</p>
            @if (rfi.status === 'OPEN') {
              <div style="display:flex; gap:8px;">
                <input [(ngModel)]="rfiReplies[rfi.id]" [name]="'reply-' + rfi.id" placeholder="Type your response..." style="flex:1;" />
                <button (click)="sendReply(rfi.id)" style="background:#16a34a; color:#fff; border:none; padding:6px 12px; border-radius:4px; cursor:pointer;">
                  Send Reply
                </button>
              </div>
            } @else {
              <p style="color:#15803d;"><strong>Your Reply:</strong> {{ rfi.response }}</p>
            }
          </div>
        }
      </div>
    }
  `
})
export class ClaimantComponent implements OnInit {
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);

  markets = signal<Market[]>([]);
  lobs = signal<LineOfBusiness[]>([]);
  myClaims = signal<Claim[]>([]);
  activeRfis = signal<InformationRequest[]>([]);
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
        const details = err?.error?.details ? '\n' + JSON.stringify(err.error.details) : '';
        alert((err?.error?.message || 'Validation failed') + details);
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
}