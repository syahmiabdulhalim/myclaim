import { Component, OnInit, inject, signal } from '@angular/core';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim } from '../../core/models/claim.model';

@Component({
  selector: 'app-staff',
  standalone: true,
  template: `
    <h2>Staff Workbench — Claims Queue</h2>

    @if (errorMessage()) {
      <div style="padding:12px; margin-bottom:16px; background:#fee2e2; color:#991b1b; border:1px solid #f87171; border-radius:6px; display:flex; justify-content:space-between;">
        <span>{{ errorMessage() }}</span>
        <button (click)="errorMessage.set('')" style="background:none; border:none; cursor:pointer; font-weight:bold;">✕</button>
      </div>
    }

    <table border="1" cellpadding="8" cellspacing="0" style="width:100%; border-collapse:collapse;">
      <tr><th>Claim #</th><th>Market</th><th>LOB</th><th>Status</th><th>Officer</th><th>Actions</th></tr>
      @for (c of claims(); track c.id) {
        <tr>
          <td>{{ c.claimNumber }}</td>
          <td>{{ c.marketCode }}</td>
          <td>{{ c.lobCode }}</td>
          <td><strong>{{ c.status }}</strong></td>
          <td>{{ c.assignedOfficerId || '-' }}</td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            @if (c.status === 'SUBMITTED') {
              <button (click)="pickUp(c.id)">Pick Up</button>
            }
            @if (c.status === 'ASSIGNED') {
              <button (click)="transition(c.id, 'IN_REVIEW')">Start Review</button>
              <button (click)="transition(c.id, 'REJECTED')">Reject</button>
            }
            @if (c.status === 'IN_REVIEW') {
              <button (click)="requestInfo(c.id)">Request Info (RFI)</button>
              <button (click)="approve(c.id)">Approve</button>
              <button (click)="transition(c.id, 'REJECTED')">Reject</button>
            }
            @if (c.status === 'APPROVED') {
              <button (click)="transition(c.id, 'SETTLED')">Settle</button>
            }
            @if (c.status === 'PENDING_INFO') {
              <span style="font-size:12px; color:#b45309;">Waiting for Claimant...</span>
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
  errorMessage = signal<string>('');

  ngOnInit() {
    this.loadClaims();
  }

  loadClaims() {
    this.claimService.getClaims().subscribe(data => this.claims.set(data));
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
    const msg = err?.error?.message || 'Action failed. Please refresh and try again.';
    this.errorMessage.set(msg);
    this.loadClaims();
  }
}