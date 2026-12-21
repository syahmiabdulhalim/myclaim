import { Component, ElementRef, afterNextRender, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/** The project's front page: what the platform does, for whom, and how a claim moves. Every fact here comes from the code. */
@Component({
  selector: 'app-about',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './about.component.html'
})
export class AboutComponent {
  auth = inject(AuthService);
  /** Signed in, the call to action is the way back to work, not a second sign-in. */
  home() {
    return ({ CLAIMANT: { link: '/claimant', label: 'Go to my claims' }, STAFF: { link: '/staff', label: 'Go to the claims queue' },
      MANAGER: { link: '/manager', label: 'Go to the overview' } } as Record<string, { link: string; label: string }>)[this.auth.role() ?? ''];
  }

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    // Sections below the first screen rise in once, as they are scrolled to. Without the observer, or with
    // reduced motion, nothing is hidden: the hidden state only exists under .reveal-ready.
    afterNextRender(() => {
      if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const io = new IntersectionObserver(entries => entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      }), { rootMargin: '0px 0px -10% 0px' });
      host.classList.add('reveal-ready');
      host.querySelectorAll('[data-reveal]').forEach(el => io.observe(el));
    });
  }

  // ClaimStatus.allowedTransitions and ClaimService.calculateSlaDueAt
  readonly steps = [
    { name: 'Submitted', sla: '24h', who: 'Claimant files it against a live policy' },
    { name: 'Assigned', sla: '48h', who: 'An officer picks it up' },
    { name: 'In review', sla: '72h', who: 'The officer sets a reserve and checks documents' },
    { name: 'Approved', sla: '48h', who: 'Only once a reserve is set' },
    { name: 'Settled', sla: 'Closed', who: 'Only once a payment is recorded' },
  ];

  readonly roles = [
    { name: 'Claimant', does: 'Files a claim, uploads evidence, answers requests for information and follows the status of each claim' },
    { name: 'Staff', does: 'Works the queue by SLA and triage score, requests information, keeps the reserve and payment ledger, approves, rejects and settles' },
    { name: 'Manager', does: 'Sees every claim by market, the money still held in reserve against what was paid, claims past SLA, and manages accounts' },
  ];

  readonly checks = [
    { name: 'Policy check', body: 'A claim is accepted only when the policy exists, belongs to the claimant\'s market and line, and was in force on the incident date' },
    { name: 'Triage score', body: 'Incident within 30 days of policy start +30, reported over 30 days late +20, each claim on the same policy in the last 12 months +15 up to 45, reserve at half the sum insured or more +30. A score of 50 makes the claim High priority' },
    { name: 'SLA clock', body: 'Each status has its own deadline. High priority halves it, never below 12 hours. Waiting on the claimant gives 120 hours' },
    { name: 'Reserve and payment ledger', body: 'Every reserve change and payment is an entry that cannot be edited or deleted. Totals come from the entries, and settling releases what was not paid' },
    { name: 'Requests for information', body: 'Staff ask a question, the claim waits in Pending info, and the claimant\'s reply sends it back to review' },
    { name: 'Audit trail and documents', body: 'Every move is logged with who made it. Evidence is PDF, JPG or PNG up to 5 MB, visible to the claimant who filed it, staff and managers' },
  ];

  readonly markets = [
    { code: 'MY', name: 'Malaysia', currency: 'MYR' },
    { code: 'SG', name: 'Singapore', currency: 'SGD' },
    { code: 'TH', name: 'Thailand', currency: 'THB' },
    { code: 'ID', name: 'Indonesia', currency: 'IDR' },
    { code: 'PH', name: 'Philippines', currency: 'PHP' },
  ];

  readonly stack = [
    { part: 'Interface', tech: 'Angular 22, Tailwind 4' },
    { part: 'Service', tech: 'Spring Boot 4.2 on Java 21, JWT sign in with role checks' },
    { part: 'Data', tech: 'PostgreSQL 16, schema in Flyway migrations' },
    { part: 'Run', tech: 'Docker Compose, or each part on its own' },
  ];

  readonly accounts = [
    { user: 'claimant-01', role: 'Claimant' },
    { user: 'staff-01', role: 'Staff' },
    { user: 'manager-01', role: 'Manager' },
  ];

  readonly policies = [
    { no: 'POL-MY-1001', what: 'Malaysia, Motor, in force to 2027' },
    { no: 'POL-SG-2001', what: 'Singapore, Property, in force to 2027' },
    { no: 'POL-MY-0999', what: 'Malaysia, Motor, expired: shows a rejected filing' },
  ];
}
