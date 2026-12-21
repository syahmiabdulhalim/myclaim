import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ClaimService } from '../../core/services/claim.service';
import { AuthService } from '../../core/services/auth.service';
import { CLAIM_PATH, PublicClaimStatus, codeLabel, statusTag } from '../../core/models/claim.model';
import { IconComponent } from '../../core/ui/icon.component';

/** Public: anyone with a claim number and its policy number can see where the claim is, without signing in. */
@Component({
  selector: 'app-status',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, IconComponent],
  templateUrl: './status.component.html'
})
export class StatusComponent {
  private api = inject(ClaimService);
  auth = inject(AuthService);
  readonly codeLabel = codeLabel;
  readonly statusTag = statusTag;
  readonly path = CLAIM_PATH;

  claimNumber = '';
  policyNumber = '';
  checking = signal(false);
  error = signal('');
  result = signal<PublicClaimStatus | null>(null);

  /** Pending info sits at In review on the path; a rejected claim has no place on it. */
  step = computed(() => {
    const s = this.result()?.status ?? '';
    return s === 'PENDING_INFO' ? this.path.indexOf('IN_REVIEW') : this.path.indexOf(s as typeof CLAIM_PATH[number]);
  });

  check() {
    if (this.checking() || !this.claimNumber.trim() || !this.policyNumber.trim()) return;
    this.checking.set(true);
    this.error.set('');
    this.result.set(null);
    this.api.checkStatus(this.claimNumber.trim(), this.policyNumber.trim()).subscribe({
      next: r => { this.checking.set(false); this.result.set(r); },
      error: err => {
        this.checking.set(false);
        this.error.set(err?.status === 404
          ? 'No claim matches that claim number and policy number. Check both against your confirmation'
          : err?.status === 429
            ? 'Too many checks from this connection. Wait a minute, then try again'
            : 'Could not check the status right now. Try again in a minute');
      }
    });
  }
}
