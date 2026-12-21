import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { QUEUE_PAGE_SIZE, QueueFilters } from '../../core/queue-filters';
import { Claim, codeLabel, priorityTag, slaTag, statusTag } from '../../core/models/claim.model';
import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { TableCardComponent } from '../../core/ui/table-card.component';
import { TableStateComponent } from '../../core/ui/table-state.component';

/** The officer's queue. The server filters, sorts and pages it; picking up happens here, everything else on the claim's own page. */
import { PagerComponent } from '../../core/ui/pager.component';

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [RouterLink, IconButtonComponent, TableCardComponent, TableStateComponent, PagerComponent],
  templateUrl: './staff.component.html'
})
export class StaffComponent {
  readonly codeLabel = codeLabel;
  readonly statusTag = statusTag;
  readonly slaTag = slaTag;
  readonly priorityTag = priorityTag;
  readonly statuses = ['SUBMITTED', 'ASSIGNED', 'IN_REVIEW', 'PENDING_INFO', 'APPROVED', 'SETTLED', 'REJECTED'];
  private claimService = inject(ClaimService);
  private roleService = inject(RoleService);
  f = inject(QueueFilters);

  claims = signal<Claim[]>([]);
  total = signal(0);
  loading = signal(true);
  loadError = signal(false);
  errorMessage = signal<string>('');
  private refresh = signal(0);

  readonly pageSize = QUEUE_PAGE_SIZE;

  constructor() {
    combineLatest([toObservable(this.f.params), toObservable(this.refresh)]).pipe(
      // Typing in search changes the params on every key: wait for a pause before asking the server.
      debounceTime(200),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      tap(() => { if (!this.claims().length) this.loading.set(true); this.loadError.set(false); }),
      switchMap(([params]) => this.claimService.getQueue(params).pipe(catchError(() => of(null)))),
      takeUntilDestroyed(inject(DestroyRef))
    ).subscribe(page => {
      this.loading.set(false);
      if (!page) { this.loadError.set(true); return; }
      this.claims.set(page.items);
      this.total.set(page.total);
    });
  }

  loadClaims() {
    this.refresh.update(n => n + 1);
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
