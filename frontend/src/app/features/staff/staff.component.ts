import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { QueueFilters, filterQueue } from '../../core/queue-filters';
import { Claim, codeLabel, priorityTag, slaTag, statusTag } from '../../core/models/claim.model';

/** The officer's queue. Picking up happens here; everything else happens on the claim's own page. */
import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { TableCardComponent } from '../../core/ui/table-card.component';

import { TableStateComponent } from '../../core/ui/table-state.component';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [RouterLink, IconButtonComponent, TableCardComponent, TableStateComponent],
  templateUrl: './staff.component.html'
})
export class StaffComponent implements OnInit {
  readonly codeLabel = codeLabel;
  readonly statusTag = statusTag;
  readonly slaTag = slaTag;
  readonly priorityTag = priorityTag;
  readonly statuses = ['SUBMITTED', 'ASSIGNED', 'IN_REVIEW', 'PENDING_INFO', 'APPROVED', 'SETTLED', 'REJECTED'];
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);
  f = inject(QueueFilters);

  claims = signal<Claim[]>([]);
  loading = signal(true);
  loadError = signal(false);
  errorMessage = signal<string>('');

  // shortcut: filters run in the browser over the whole list, fine for hundreds of claims; move them to query params on GET /claims when the queue grows past that.
  shown = computed(() => filterQueue(this.claims(), {
    q: this.f.q(), status: this.f.status(), mine: this.f.mine(), urgent: this.f.urgent(), high: this.f.high(), sort: this.f.sort()
  }, this.roleService.currentUserId()));

  ngOnInit() { this.loadClaims(); }

  loadClaims() {
    // Skeleton on the first load only: a refresh keeps the rows on screen until the new ones arrive.
    if (!this.claims().length) this.loading.set(true);
    this.loadError.set(false);
    this.claimService.getClaims().subscribe({
      next: data => { this.claims.set(data); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); }
    });
  }

  value(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  pickUp(id: string) {
    this.errorMessage.set('');
    this.claimService.assignClaim(id, this.roleService.currentUserId()).subscribe({
      next: () => this.loadClaims(),
      error: err => { this.errorMessage.set(err?.error?.message || 'Action failed. Refresh and try again.'); this.loadClaims(); }
    });
  }
}
