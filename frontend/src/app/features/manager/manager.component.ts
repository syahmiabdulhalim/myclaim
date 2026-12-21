import { RouterLink } from '@angular/router';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, CurrencyPipe, PercentPipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import {
  AnalyticsSummary,
  Claim,
  Market,
  codeLabel,
  priorityTag,
  slaTag,
  statusTag
} from '../../core/models/claim.model';

import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { TableCardComponent } from '../../core/ui/table-card.component';

import { TableStateComponent } from '../../core/ui/table-state.component';

import { PagerComponent } from '../../core/ui/pager.component';

@Component({
  selector: 'app-manager',
  standalone: true,
  imports: [FormsModule, DecimalPipe, CurrencyPipe, PercentPipe, RouterLink, IconButtonComponent, TableCardComponent, TableStateComponent, PagerComponent],
  templateUrl: './manager.component.html'
})
export class ManagerComponent implements OnInit {
  readonly codeLabel = codeLabel;
  readonly badgeClass = statusTag;
  readonly slaBadge = slaTag;
  readonly priorityClass = priorityTag;
  private claimService = inject(ClaimService);
  markets = signal<Market[]>([]);
  claims = signal<Claim[]>([]);
  page = signal(0);
  total = signal(0);
  readonly pageSize = 25;
  loading = signal(true);
  loadError = signal(false);
  selectedMarket = '';
  summary = signal<AnalyticsSummary | null>(null);
  summaryError = signal(false);

  /** Share of the money already paid out: settled over (outstanding + settled). */
  paidShare(s: AnalyticsSummary): number {
    const total = s.totalReserveUsd + s.totalSettledUsd;
    return total > 0 ? s.totalSettledUsd / total : 0;
  }


  private destroyRef = inject(DestroyRef);
  private events?: EventSource;
  private reloadTimer?: ReturnType<typeof setTimeout>;

  /** Live updates: when a claim changes, reload the figures and the list (once per burst of changes). */
  private listen() {
    this.events = this.claimService.dashboardEvents();
    this.events.addEventListener('claim', () => {
      clearTimeout(this.reloadTimer);
      this.reloadTimer = setTimeout(() => { this.loadSummary(); this.loadClaims(); }, 500);
    });
    // The browser retries a dropped stream by itself; a refused one (session ran out) closes. Loading the
    // summary renews the session through the interceptor, then the stream opens again.
    this.events.onerror = () => {
      if (this.events?.readyState !== EventSource.CLOSED) return;
      this.reloadTimer = setTimeout(() => { this.loadSummary(); this.listen(); }, 5000);
    };
  }

  ngOnInit() {
    this.listen();
    this.destroyRef.onDestroy(() => { clearTimeout(this.reloadTimer); this.events?.close(); });
    this.loadSummary();
    this.claimService.getMarkets(true).subscribe(data => this.markets.set(data));
    this.loadClaims();
  }

  loadSummary() {
    this.summaryError.set(false);
    this.claimService.getAnalyticsSummary().subscribe({
      next: data => this.summary.set(data),
      error: () => this.summaryError.set(true)
    });
  }

  /** A new market starts again from the first page. */
  changeMarket() {
    this.page.set(0);
    this.loadClaims();
  }

  goTo(page: number) {
    this.page.set(page);
    this.loadClaims();
  }

  loadClaims() {
    const filters = { marketCode: this.selectedMarket || undefined, page: this.page(), size: this.pageSize };
    // Skeleton on the first load only: a refresh keeps the rows on screen until the new ones arrive.
    if (!this.claims().length) this.loading.set(true);
    this.loadError.set(false);
    this.claimService.getClaims(filters).subscribe({
      next: data => { this.claims.set(data.items); this.total.set(data.total); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); }
    });
  }
}
