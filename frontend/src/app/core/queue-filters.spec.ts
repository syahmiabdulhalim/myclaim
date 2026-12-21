import { TestBed } from '@angular/core/testing';
import { QueueFilters } from './queue-filters';

describe('QueueFilters', () => {
  let f: QueueFilters;
  beforeEach(() => { f = TestBed.inject(QueueFilters); f.reset(); });

  it('asks for open claims by deadline, first page, by default', () => {
    expect(f.params()).toEqual({ status: 'OPEN', sort: 'sla', page: '0', size: '25' });
    expect(f.isDefault()).toBe(true);
  });

  it('sends only the filters that are on, with the search trimmed', () => {
    f.set(f.q, '  clm-my ');
    f.set(f.mine, true);
    f.set(f.high, true);
    expect(f.params()).toEqual({ status: 'OPEN', sort: 'sla', page: '0', size: '25', q: 'clm-my', mine: 'true', high: 'true' });
  });

  it('goes back to the first page when a filter changes', () => {
    f.page.set(3);
    f.set(f.urgent, true);
    expect(f.page()).toBe(0);
  });

  it('reset clears filters and the page', () => {
    f.set(f.status, 'ALL');
    f.page.set(2);
    f.reset();
    expect(f.isDefault()).toBe(true);
    expect(f.page()).toBe(0);
  });
});
