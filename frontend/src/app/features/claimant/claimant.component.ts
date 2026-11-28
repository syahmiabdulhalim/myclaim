import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, LineOfBusiness, Market } from '../../core/models/claim.model';

@Component({
  selector: 'app-claimant',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>Claimant Portal — Submit New Claim</h2>
    <form (ngSubmit)="submit()" style="display:grid; gap:10px; max-width:500px; margin-bottom:24px;">
      <select [(ngModel)]="form.marketCode" name="marketCode" required>
        <option value="">-- Select Market --</option>
        @for (m of markets(); track m.code) {
          <option [value]="m.code">{{ m.name }} ({{ m.currencyCode }})</option>
        }
      </select>

      <select [(ngModel)]="form.lobCode" name="lobCode" required>
        <option value="">-- Select Line of Business --</option>
        @for (l of lobs(); track l.code) {
          <option [value]="l.code">{{ l.displayName }}</option>
        }
      </select>

      <input [(ngModel)]="form.policyNumber" name="policyNumber" placeholder="Policy Number (e.g. POL-MY-1001)" required />
      <textarea [(ngModel)]="form.description" name="description" placeholder="Incident description" rows="3" required></textarea>
      <button type="submit" style="padding:8px; background:#2563eb; color:#fff; border:none; border-radius:6px; cursor:pointer;">
        Submit Claim
      </button>
    </form>

    <h3>My Submitted Claims</h3>
    <table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse;">
      <tr><th>Claim #</th><th>Market</th><th>LOB</th><th>Policy</th><th>Status</th></tr>
      @for (c of myClaims(); track c.id) {
        <tr>
          <td>{{ c.claimNumber }}</td>
          <td>{{ c.marketCode }}</td>
          <td>{{ c.lobCode }}</td>
          <td>{{ c.policyNumber }}</td>
          <td><strong>{{ c.status }}</strong></td>
        </tr>
      }
    </table>
  `
})
export class ClaimantComponent implements OnInit {
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);

  markets = signal<Market[]>([]);
  lobs = signal<LineOfBusiness[]>([]);
  myClaims = signal<Claim[]>([]);

  form = { marketCode: '', lobCode: '', policyNumber: '', description: '' };

  ngOnInit() {
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.claimService.getLobs().subscribe(data => this.lobs.set(data));
    this.loadMyClaims();
  }

  loadMyClaims() {
    this.claimService.getClaims({ claimantId: this.roleService.currentUserId() })
      .subscribe(data => this.myClaims.set(data));
  }

  submit() {
    this.claimService.createClaim({
      ...this.form,
      claimantId: this.roleService.currentUserId(),
      incidentDetails: {}
    }).subscribe(() => {
      this.form = { marketCode: '', lobCode: '', policyNumber: '', description: '' };
      this.loadMyClaims();
    });
  }
}