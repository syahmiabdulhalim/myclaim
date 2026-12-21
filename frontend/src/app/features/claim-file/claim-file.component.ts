import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { ClaimService } from '../../core/services/claim.service';
import { AuthService } from '../../core/services/auth.service';
import {
  CLAIM_PATH, Claim, ClaimAuditLog, ClaimDocument, ClaimTransaction, InformationRequest,
  codeLabel, priorityTag, slaTag, statusTag
} from '../../core/models/claim.model';

/** One claim, everything about it on one page: where it is, what happened, the money, the questions, the evidence and the history. */
import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { IconComponent } from '../../core/ui/icon.component';

@Component({
  selector: 'app-claim-file',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, RouterLink, IconButtonComponent, IconComponent],
  templateUrl: './claim-file.component.html'
})
export class ClaimFileComponent implements OnInit {
  readonly codeLabel = codeLabel;
  readonly statusTag = statusTag;
  readonly slaTag = slaTag;
  readonly priorityTag = priorityTag;
  readonly path = CLAIM_PATH;
  private api = inject(ClaimService);
  private route = inject(ActivatedRoute);
  auth = inject(AuthService);

  claim = signal<Claim | null>(null);
  notFound = signal(false);
  loadFailed = signal(false);
  transactions = signal<ClaimTransaction[]>([]);
  documents = signal<ClaimDocument[]>([]);
  rfis = signal<InformationRequest[]>([]);
  history = signal<ClaimAuditLog[]>([]);
  error = signal('');
  uploadError = signal('');
  busy = signal(false);
  // Reject and settle cannot be undone: the first click arms the button, the second commits.
  confirming = signal('');

  entry: { type: 'RESERVE' | 'PAYMENT'; amount: number | null; note: string } = { type: 'RESERVE', amount: null, note: '' };
  question = '';
  replies: Record<string, string> = {};

  isStaff = computed(() => this.auth.role() === 'STAFF' || this.auth.role() === 'MANAGER');
  isClaimant = computed(() => this.auth.role() === 'CLAIMANT');
  backLink = computed(() => ({ CLAIMANT: '/claimant', STAFF: '/staff', MANAGER: '/manager' }[this.auth.role() ?? 'CLAIMANT']));
  backLabel = computed(() => (this.isClaimant() ? 'My claims' : this.auth.role() === 'MANAGER' ? 'Overview' : 'Claims queue'));
  closed = computed(() => ['SETTLED', 'REJECTED'].includes(this.claim()?.status ?? ''));
  outstanding = computed(() => (this.claim()?.estimatedReserve ?? 0) - (this.claim()?.settledAmount ?? 0));
  /** Index on the main path; Pending info sits at In review, Rejected at wherever it stopped. */
  step = computed(() => {
    const s = this.claim()?.status ?? '';
    if (s === 'PENDING_INFO') return this.path.indexOf('IN_REVIEW');
    if (s === 'REJECTED') {
      const last = [...this.history()].reverse().find(h => h.toStatus === 'REJECTED')?.fromStatus ?? 'IN_REVIEW';
      return Math.max(0, this.path.indexOf(last as typeof CLAIM_PATH[number]));
    }
    return this.path.indexOf(s as typeof CLAIM_PATH[number]);
  });
  details = computed(() => Object.entries(this.claim()?.incidentDetails ?? {})
    .filter(([, v]) => v !== null && v !== '')
    .map(([k, v]) => ({ label: k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase()), value: String(v) })));

  /** History lines read as what happened, not as the audit code. */
  historyLabel(h: ClaimAuditLog): string {
    const labels: Record<string, string> = {
      CREATE: 'Filed', CLAIM_ASSIGNED: 'Picked up', RFI_REQUESTED: 'Asked for information',
      RFI_RESPONDED: 'Claimant replied', RESERVE_CHANGED: 'Reserve changed', PAYMENT_MADE: 'Payment recorded'
    };
    if (h.action === 'STATUS_UPDATED' && h.toStatus) return 'Moved to ' + codeLabel(h.toStatus).toLowerCase();
    return labels[h.action] ?? codeLabel(h.action);
  }

  /** These actions log a fixed sentence ("Claim updated") that the label already says. */
  quietNote(h: ClaimAuditLog): boolean {
    return ['CREATE', 'STATUS_UPDATED', 'CLAIM_ASSIGNED'].includes(h.action);
  }

  ngOnInit() {
    this.route.paramMap.subscribe(p => this.load(p.get('id')!));
  }

  retry() {
    this.load(this.route.snapshot.paramMap.get('id')!);
  }

  load(id: string) {
    this.api.getClaim(id).subscribe({
      next: c => { this.claim.set(c); this.notFound.set(false); this.loadFailed.set(false); this.loadRest(c.id); },
      // 404 and 403 mean "not yours or not there"; anything else is the network or the server, and worth a retry.
      error: err => [403, 404].includes(err?.status) ? this.notFound.set(true) : this.loadFailed.set(true)
    });
  }

  private loadRest(id: string) {
    forkJoin({ docs: this.api.getDocuments(id), rfis: this.api.getRfis(id), history: this.api.getAuditLogs(id) })
      .subscribe(r => { this.documents.set(r.docs); this.rfis.set(r.rfis); this.history.set([...r.history].reverse()); });
    if (this.isStaff()) this.api.getTransactions(id).subscribe(t => this.transactions.set(t));
  }

  /** Re-reads the claim and its side lists after any change, so every part of the page agrees. */
  private refresh() {
    const c = this.claim();
    if (c) this.load(c.id);
  }

  private run<T>(call: import('rxjs').Observable<T>, after?: () => void) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    call.subscribe({
      next: () => { this.busy.set(false); after?.(); this.refresh(); },
      error: err => { this.busy.set(false); this.error.set(err?.error?.message || 'That did not go through. Refresh and try again.'); this.refresh(); }
    });
  }

  pickUp() { this.run(this.api.assignClaim(this.claim()!.id, this.auth.username())); }

  move(status: string) {
    this.confirming.set('');
    this.run(this.api.updateClaim(this.claim()!.id, { status }));
  }

  act(status: 'REJECTED' | 'SETTLED') {
    if (this.confirming() !== status) { this.confirming.set(status); return; }
    this.move(status);
  }

  // Resending the same entry (after a timeout or error) reuses its key, so the server posts it at most once.
  private entryKey = { entry: '', key: '' };

  postEntry() {
    const { type, amount, note } = this.entry;
    if (amount === null) return;
    const sig = JSON.stringify([this.claim()!.id, type, amount]);
    if (this.entryKey.entry !== sig) this.entryKey = { entry: sig, key: crypto.randomUUID() };
    this.run(this.api.postTransaction(this.claim()!.id, { type, amount, note: note.trim() || undefined, idempotencyKey: this.entryKey.key }),
      () => { this.entry = { type: 'RESERVE', amount: null, note: '' }; this.entryKey = { entry: '', key: '' }; });
  }

  ask() {
    const q = this.question.trim();
    if (!q) return;
    this.run(this.api.createRfi(this.claim()!.id, q), () => this.question = '');
  }

  reply(rfiId: string) {
    const r = this.replies[rfiId]?.trim();
    if (!r) return;
    this.run(this.api.respondRfi(rfiId, r), () => delete this.replies[rfiId]);
  }

  onFile(event: Event) {
    this.uploadError.set('');
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      this.uploadError.set('Only PDF, JPG and PNG files can be uploaded');
    } else if (file.size > 5 * 1024 * 1024) {
      this.uploadError.set('The file is over 5 MB');
    } else {
      this.api.uploadDocument(this.claim()!.id, file).subscribe({
        next: () => this.api.getDocuments(this.claim()!.id).subscribe(d => this.documents.set(d)),
        error: err => this.uploadError.set(err?.error?.message || 'Upload failed. Try a PDF, JPG or PNG')
      });
    }
    input.value = '';
  }

  download(doc: ClaimDocument) {
    this.api.downloadDocument(doc.id).subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}
