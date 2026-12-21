import { Injectable, WritableSignal, computed, signal } from '@angular/core';

export type QueueSort = 'sla' | 'triage' | 'newest';
export const QUEUE_PAGE_SIZE = 25;

/** The queue's filters live here, not in the page, so opening a claim and coming back keeps them and the page. */
@Injectable({ providedIn: 'root' })
export class QueueFilters {
  readonly q = signal('');
  readonly status = signal('OPEN');
  readonly mine = signal(false);
  readonly urgent = signal(false);
  readonly high = signal(false);
  readonly sort = signal<QueueSort>('sla');
  readonly page = signal(0);

  /** What GET /claims/queue is asked for; the server filters, sorts and pages. */
  readonly params = computed(() => queueParams(this));

  /** Any filter change starts again from the first page, or a narrower result could leave you on an empty one. */
  set<T>(filter: WritableSignal<T>, value: T) {
    filter.set(value);
    this.page.set(0);
  }

  isDefault(): boolean {
    return !this.q() && this.status() === 'OPEN' && !this.mine() && !this.urgent() && !this.high() && this.sort() === 'sla';
  }

  reset() {
    this.q.set(''); this.status.set('OPEN'); this.mine.set(false); this.urgent.set(false); this.high.set(false); this.sort.set('sla'); this.page.set(0);
  }
}

type FilterState = Pick<QueueFilters, 'q' | 'status' | 'mine' | 'urgent' | 'high' | 'sort' | 'page'>;

/** Only what differs from the server's defaults goes on the URL. */
export function queueParams(f: FilterState): Record<string, string> {
  const p: Record<string, string> = { status: f.status(), sort: f.sort(), page: String(f.page()), size: String(QUEUE_PAGE_SIZE) };
  if (f.q().trim()) p['q'] = f.q().trim();
  if (f.mine()) p['mine'] = 'true';
  if (f.urgent()) p['urgent'] = 'true';
  if (f.high()) p['high'] = 'true';
  return p;
}
