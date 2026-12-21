import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { Claim, LineOfBusiness, Market, codeLabel, statusTag } from '../../core/models/claim.model';

import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { IconComponent } from '../../core/ui/icon.component';
import { TableCardComponent } from '../../core/ui/table-card.component';

import { TableStateComponent } from '../../core/ui/table-state.component';

@Component({
  selector: 'app-claimant',
  standalone: true,
  imports: [FormsModule, RouterLink, IconButtonComponent, IconComponent, TableCardComponent, TableStateComponent],
  templateUrl: './claimant.component.html'
})
export class ClaimantComponent implements OnInit {
  readonly codeLabel = codeLabel;
  readonly badgeClass = statusTag;
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);

  markets = signal<Market[]>([]);
  lobs = signal<LineOfBusiness[]>([]);
  myClaims = signal<Claim[]>([]);
  loading = signal(true);
  loadError = signal(false);
  errorMessage = signal<string>('');
  submitting = signal(false);
  submitted = signal<string>('');

  form = { marketCode: '', lobCode: '', policyNumber: '', incidentDate: '', description: '' };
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
    // Skeleton on the first load only: a refresh keeps the rows on screen until the new ones arrive.
    if (!this.myClaims().length) this.loading.set(true);
    this.loadError.set(false);
    this.claimService.getClaims({ claimantId: this.roleService.currentUserId() }).subscribe({
      next: data => { this.myClaims.set(data); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); }
    });
  }

  submit() {
    if (this.submitting()) return;
    this.errorMessage.set('');
    this.submitted.set('');
    this.submitting.set(true);
    this.claimService.createClaim({
      ...this.form,
      claimantId: this.roleService.currentUserId(),
      incidentDetails: this.incidentDetails
    }).subscribe({
      next: claim => {
        this.submitting.set(false);
        this.submitted.set(claim.claimNumber);
        this.form = { marketCode: '', lobCode: '', policyNumber: '', incidentDate: '', description: '' };
        this.incidentDetails = {};
        this.loadMyClaims();
      },
      error: err => {
        this.submitting.set(false);
        const details = err?.error?.details ? ' — ' + JSON.stringify(err.error.details) : '';
        this.errorMessage.set((err?.error?.message || 'Failed to submit claim.') + details);
      }
    });
  }
}
