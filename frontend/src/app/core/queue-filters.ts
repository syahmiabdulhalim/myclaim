import { Injectable, signal } from '@angular/core';
import { Claim } from './models/claim.model';

export type QueueSort = 'sla' | 'triage' | 'newest';

/** The queue's filters live here, not in the page, so opening a claim and coming back keeps them. */
@Injectable({ providedIn: 'root' })
export class QueueFilters {
  readonly q = signal('');
  readonly status = signal('OPEN');
  readonly mine = signal(false);
  readonly urgent = signal(false);
  readonly high = signal(false);
  readonly sort = signal<QueueSort>('sla');

  isDefault(): boolean {
    return !this.q() && this.status() === 'OPEN' && !this.mine() && !this.urgent() && !this.high() && this.sort() === 'sla';
  }

  reset() {
    this.q.set(''); this.status.set('OPEN'); this.mine.set(false); this.urgent.set(false); this.high.set(false); this.sort.set('sla');
  }
}

export interface QueueQuery { q: string; status: string; mine: boolean; urgent: boolean; high: boolean; sort: QueueSort }

const CLOSED = ['SETTLED', 'REJECTED'];

/** Filters and sorts the queue. `me` is the signed-in officer, `now` is passed in so tests can pin it. */
export function filterQueue(claims: Claim[], f: QueueQuery, me: string, now = Date.now()): Claim[] {
  const hoursLeft = (c: Claim) => (c.slaDueAt ? (new Date(c.slaDueAt).getTime() - now) / 36e5 : Infinity);
  const q = f.q.trim().toLowerCase();
  const list = claims.filter(c =>
    (f.status === 'ALL' || (f.status === 'OPEN' ? !CLOSED.includes(c.status) : c.status === f.status)) &&
    (!f.mine || c.assignedOfficerId === me) &&
    (!f.urgent || (!CLOSED.includes(c.status) && hoursLeft(c) <= 24)) &&
    (!f.high || c.priority === 'HIGH') &&
    (!q || [c.claimNumber, c.policyNumber, c.claimantId, c.assignedOfficerId ?? ''].some(v => v.toLowerCase().includes(q))));
  const by: Record<QueueSort, (a: Claim, b: Claim) => number> = {
    // Closed claims have no deadline, so they sink to the bottom.
    sla: (a, b) => hoursLeft(a) - hoursLeft(b),
    triage: (a, b) => (b.triageScore ?? 0) - (a.triageScore ?? 0),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  };
  return [...list].sort(by[f.sort]);
}
