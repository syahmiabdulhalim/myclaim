import { filterQueue, QueueQuery } from './queue-filters';
import { Claim } from './models/claim.model';

const now = Date.parse('2026-12-21T00:00:00Z');
const inHours = (h: number) => new Date(now + h * 36e5).toISOString();
const claim = (o: Partial<Claim>): Claim => ({
  id: o.claimNumber!, claimNumber: '', marketCode: 'MY', lobCode: 'MOTOR', policyNumber: 'POL-MY-1001', claimantId: 'claimant-01',
  description: '', incidentDetails: {}, status: 'SUBMITTED', createdAt: '2026-12-01', updatedAt: '2026-12-01', ...o,
});
const claims = [
  claim({ claimNumber: 'A', status: 'IN_REVIEW', assignedOfficerId: 'staff-01', slaDueAt: inHours(50), triageScore: 30, createdAt: '2026-12-03' }),
  claim({ claimNumber: 'B', status: 'SUBMITTED', slaDueAt: inHours(10), priority: 'HIGH', triageScore: 65, createdAt: '2026-12-02' }),
  claim({ claimNumber: 'C', status: 'SETTLED', assignedOfficerId: 'staff-01', slaDueAt: null, createdAt: '2026-12-04' }),
  claim({ claimNumber: 'D', status: 'ASSIGNED', assignedOfficerId: 'staff-02', slaDueAt: inHours(-3), policyNumber: 'POL-SG-2001', createdAt: '2026-12-01' }),
];
const base: QueueQuery = { q: '', status: 'OPEN', mine: false, urgent: false, high: false, sort: 'sla' };
const run = (f: Partial<QueueQuery>) => filterQueue(claims, { ...base, ...f }, 'staff-01', now).map(c => c.claimNumber);

describe('filterQueue', () => {
  it('shows open claims, most urgent first, by default', () => expect(run({})).toEqual(['D', 'B', 'A']));
  it('all claims puts closed ones last', () => expect(run({ status: 'ALL' })).toEqual(['D', 'B', 'A', 'C']));
  it('one status', () => expect(run({ status: 'SETTLED' })).toEqual(['C']));
  it('assigned to me', () => expect(run({ mine: true })).toEqual(['A']));
  it('due within 24h includes overdue', () => expect(run({ urgent: true })).toEqual(['D', 'B']));
  it('high priority', () => expect(run({ high: true })).toEqual(['B']));
  it('searches policy, case-insensitive', () => expect(run({ q: 'pol-sg' })).toEqual(['D']));
  it('sorts by triage and by newest', () => {
    expect(run({ sort: 'triage' })).toEqual(['B', 'A', 'D']);
    expect(run({ sort: 'newest' })).toEqual(['A', 'B', 'D']);
  });
});
