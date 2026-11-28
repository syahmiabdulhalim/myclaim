import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClaimService } from '../../core/services/claim.service';
import { Claim, Market } from '../../core/models/claim.model';

@Component({
  selector: 'app-manager',
  standalone: true,
  imports: [FormsModule],
  template: `
    <h2>Manager Overview — APAC Claims</h2>
    <div style="margin-bottom:16px; display:flex; gap:10px; align-items:center;">
      <label>Filter Market:</label>
      <select [(ngModel)]="selectedMarket" (change)="loadClaims()">
        <option value="">All Markets</option>
        @for (m of markets(); track m.code) {
          <option [value]="m.code">{{ m.name }}</option>
        }
      </select>
    </div>

    <table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse;">
      <tr><th>Claim #</th><th>Market</th><th>LOB</th><th>Status</th><th>Officer</th><th>Reserve</th><th>Settled</th></tr>
      @for (c of claims(); track c.id) {
        <tr>
          <td>{{ c.claimNumber }}</td>
          <td>{{ c.marketCode }}</td>
          <td>{{ c.lobCode }}</td>
          <td><strong>{{ c.status }}</strong></td>
          <td>{{ c.assignedOfficerId || 'Unassigned' }}</td>
          <td>{{ c.estimatedReserve }}</td>
          <td>{{ c.settledAmount }}</td>
        </tr>
      }
    </table>
  `
})
export class ManagerComponent implements OnInit {
  private claimService = inject(ClaimService);
  markets = signal<Market[]>([]);
  claims = signal<Claim[]>([]);
  selectedMarket = '';

  ngOnInit() {
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.loadClaims();
  }

  loadClaims() {
    this.claimService.getClaims({ marketCode: this.selectedMarket || undefined })
      .subscribe(data => this.claims.set(data));
  }
}