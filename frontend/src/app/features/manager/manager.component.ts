import { RouterLink } from '@angular/router';
import { Component, OnInit, inject, signal } from '@angular/core';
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

@Component({
  selector: 'app-manager',
  standalone: true,
  imports: [FormsModule, DecimalPipe, CurrencyPipe, PercentPipe, RouterLink, IconButtonComponent, TableCardComponent, TableStateComponent],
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
  loading = signal(true);
  loadError = signal(false);
  selectedMarket = '';
  summary = signal<AnalyticsSummary | null>(null);

  /** Share of the money already paid out: settled over (outstanding + settled). */
  paidShare(s: AnalyticsSummary): number {
    const total = s.totalReserveUsd + s.totalSettledUsd;
    return total > 0 ? s.totalSettledUsd / total : 0;
  }


  ngOnInit() {
    this.claimService.getAnalyticsSummary().subscribe(data => this.summary.set(data));
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.loadClaims();
  }

  loadClaims() {
    const filters = this.selectedMarket ? { marketCode: this.selectedMarket } : {};
    // Skeleton on the first load only: a refresh keeps the rows on screen until the new ones arrive.
    if (!this.claims().length) this.loading.set(true);
    this.loadError.set(false);
    this.claimService.getClaims(filters).subscribe({
      next: data => { this.claims.set(data); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); }
    });
  }
}
