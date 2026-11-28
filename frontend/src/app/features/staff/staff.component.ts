import { Component, OnInit, inject, signal } from '@angular/core';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim } from '../../core/models/claim.model';

@Component({
  selector: 'app-staff',
  standalone: true,
  template: `
    <h2>Staff Workbench — Claims Queue</h2>
    <table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse;">
      <tr><th>Claim #</th><th>Market</th><th>LOB</th><th>Status</th><th>Officer</th><th>Actions</th></tr>
      @for (c of claims(); track c.id) {
        <tr>
          <td>{{ c.claimNumber }}</td>
          <td>{{ c.marketCode }}</td>
          <td>{{ c.lobCode }}</td>
          <td><strong>{{ c.status }}</strong></td>
          <td>{{ c.assignedOfficerId || '-' }}</td>
          <td style="display:flex; gap:6px;">
            @if (!c.assignedOfficerId) {
              <button (click)="pickUp(c.id)">Pick Up</button>
            }
            @if (c.status === 'ASSIGNED') {
              <button (click)="approve(c.id)">Approve</button>
            }
          </td>
        </tr>
      }
    </table>
  `
})
export class StaffComponent implements OnInit {
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);
  claims = signal<Claim[]>([]);

  ngOnInit() {
    this.loadClaims();
  }

  loadClaims() {
    this.claimService.getClaims().subscribe(data => this.claims.set(data));
  }

  pickUp(id: string) {
    this.claimService.assignClaim(id, this.roleService.currentUserId())
      .subscribe(() => this.loadClaims());
  }

  approve(id: string) {
    this.claimService.updateClaim(id, { status: 'APPROVED', estimatedReserve: 1500, settledAmount: 1500 })
      .subscribe(() => this.loadClaims());
  }
}