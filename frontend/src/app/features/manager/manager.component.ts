import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import {
  AnalyticsSummary,
  Claim,
  ClaimAuditLog,
  CreateUserRequest,
  Market,
  UserSummary
} from '../../core/models/claim.model';

@Component({
  selector: 'app-manager',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe],
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h2 class="text-2xl font-bold text-slate-900">Manager Overview — All Claims</h2>
        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-2">
            <label class="text-sm text-slate-600 font-medium">Filter Market:</label>
            <select [(ngModel)]="selectedMarket" (change)="loadClaims()"
              class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white">
              <option value="">All Markets</option>
              @for (m of markets(); track m.code) {
                <option [value]="m.code">{{ m.name }} ({{ m.code }})</option>
              }
            </select>
          </div>
          <button (click)="toggleUsers()"
            class="px-3 py-1.5 text-sm font-medium bg-slate-800 text-white rounded-md hover:bg-slate-900 cursor-pointer">
            {{ showUsers() ? 'Hide Users' : 'User Directory' }}
          </button>
        </div>
      </div>

      @if (summary(); as s) {
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Claims</p>
            <p class="text-2xl font-bold text-slate-900 mt-1">{{ s.totalClaims }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Open / In Progress</p>
            <p class="text-2xl font-bold text-blue-600 mt-1">{{ s.openClaims }}</p>
          </div>
          <div class="bg-white border border-red-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-red-600 uppercase">Overdue SLA</p>
            <p class="text-2xl font-bold text-red-600 mt-1">{{ s.overdueClaims }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Reserve (USD)</p>
            <p class="text-2xl font-bold text-amber-600 mt-1">$ {{ s.totalReserveUsd | number:'1.2-2' }}</p>
          </div>
          <div class="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
            <p class="text-xs font-semibold text-slate-500 uppercase">Total Settled (USD)</p>
            <p class="text-2xl font-bold text-emerald-600 mt-1">$ {{ s.totalSettledUsd | number:'1.2-2' }}</p>
          </div>
        </div>
      }

      @if (showUsers()) {
        <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="font-semibold text-slate-900">Registered Accounts ({{ users().length }})</h3>
            <button (click)="showUsers.set(false)" class="text-xs text-slate-500 hover:text-slate-800 cursor-pointer">Close</button>
          </div>

          <form (ngSubmit)="createUser()" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <input [(ngModel)]="newUser.username" name="username" placeholder="Username (e.g. staff-02)" required
              class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white" />
            <input [(ngModel)]="newUser.fullName" name="fullName" placeholder="Full Name" required
              class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white" />
            <input [(ngModel)]="newUser.password" name="password" type="password" placeholder="Password (min 6 chars)" required
              class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white" />
            <select [(ngModel)]="newUser.role" name="role"
              class="px-3 py-1.5 border border-slate-300 rounded-md text-sm bg-white">
              <option value="CLAIMANT">CLAIMANT</option>
              <option value="STAFF">STAFF</option>
              <option value="MANAGER">MANAGER</option>
            </select>
            <button type="submit" [disabled]="creatingUser()"
              class="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-md text-sm cursor-pointer">
              {{ creatingUser() ? 'Creating...' : 'Create User' }}
            </button>
          </form>

          @if (userError()) {
            <p class="text-xs text-red-600 font-medium">{{ userError() }}</p>
          }
          @if (userSuccess()) {
            <p class="text-xs text-emerald-700 font-medium">{{ userSuccess() }}</p>
          }

          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
                <tr>
                  <th class="px-4 py-2.5">Username</th>
                  <th class="px-4 py-2.5">Full Name</th>
                  <th class="px-4 py-2.5">Role</th>
                  <th class="px-4 py-2.5">Status</th>
                  <th class="px-4 py-2.5">Created</th>
                  <th class="px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                @for (u of users(); track u.id) {
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-2.5 font-mono text-slate-900">{{ u.username }}</td>
                    <td class="px-4 py-2.5 text-slate-700">{{ u.fullName }}</td>
                    <td class="px-4 py-2.5">
                      <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                        {{ u.role }}
                      </span>
                    </td>
                    <td class="px-4 py-2.5">
                      <span [class]="u.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'"
                        class="px-2 py-0.5 rounded-full text-xs font-semibold">
                        {{ u.enabled ? 'Active' : 'Disabled' }}
                      </span>
                    </td>
                    <td class="px-4 py-2.5 text-slate-500 text-xs">{{ u.createdAt | date:'short' }}</td>
                    <td class="px-4 py-2.5">
                      <button (click)="toggleUserStatus(u)"
                        [disabled]="togglingUserId() === u.id || u.username === roleService.currentUserId()"
                        [title]="u.username === roleService.currentUserId() ? 'Cannot disable your own active account' : ''"
                        [class]="u.enabled
                          ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'"
                        class="px-2.5 py-1 border rounded text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                        {{ u.enabled ? 'Disable' : 'Enable' }}
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-4 text-center text-slate-500">No users found.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <div class="overflow-x-auto bg-white border border-slate-200 rounded-lg shadow-sm">
        <table class="w-full text-left text-sm">
          <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-xs">
            <tr>
              <th class="px-4 py-3">Claim #</th>
              <th class="px-4 py-3">Market</th>
              <th class="px-4 py-3">LOB</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">SLA / Priority</th>
              <th class="px-4 py-3">Officer</th>
              <th class="px-4 py-3 text-right">Reserve</th>
              <th class="px-4 py-3 text-right">Settled</th>
              <th class="px-4 py-3">Audit</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            @for (c of claims(); track c.id) {
              <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-slate-900">{{ c.claimNumber }}</td>
                <td class="px-4 py-3">{{ c.marketCode }}</td>
                <td class="px-4 py-3">{{ c.lobCode }}</td>
                <td class="px-4 py-3">
                  <span [class]="badgeClass(c.status)" class="px-2.5 py-0.5 rounded-full text-xs font-semibold">
                    {{ c.status }}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-col gap-1 items-start">
                    <span [class]="slaBadge(c).css" class="px-2 py-0.5 rounded-full text-xs">
                      {{ slaBadge(c).label }}
                    </span>
                    <span [class]="priorityClass(c.priority)" class="px-2 py-0.5 rounded text-[10px] uppercase font-semibold">
                      {{ c.priority || 'NORMAL' }}
                    </span>
                  </div>
                </td>
                <td class="px-4 py-3 text-slate-600">{{ c.assignedOfficerId || '-' }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ c.estimatedReserve ? (c.estimatedReserve | number:'1.2-2') : '-' }}</td>
                <td class="px-4 py-3 text-right font-mono">{{ c.settledAmount ? (c.settledAmount | number:'1.2-2') : '-' }}</td>
                <td class="px-4 py-3">
                  <button (click)="viewHistory(c)"
                    class="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs hover:bg-slate-200 cursor-pointer">
                    History
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" class="px-4 py-6 text-center text-slate-500">No claims found.</td></tr>
            }
          </tbody>
        </table>
      </div>

      @if (selectedClaimNumber()) {
        <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
          <div class="flex justify-between items-center mb-3">
            <h3 class="font-semibold text-slate-900">Audit Trail — {{ selectedClaimNumber() }}</h3>
            <button (click)="selectedClaimNumber.set('')" class="text-xs text-slate-500 hover:text-slate-800 cursor-pointer">Close</button>
          </div>
          <div class="space-y-2 text-sm">
            @for (log of auditLogs(); track log.id) {
              <div class="p-3 bg-slate-50 rounded border border-slate-100 flex justify-between items-start">
                <div>
                  <span class="font-semibold text-slate-800">{{ log.action }}</span>
                  <span class="text-slate-500"> by {{ log.performedBy }}</span>
                  @if (log.fromStatus || log.toStatus) {
                    <span class="ml-2 text-xs text-blue-700">({{ log.fromStatus || 'NEW' }} → {{ log.toStatus }})</span>
                  }
                  @if (log.notes) {
                    <p class="text-slate-600 mt-0.5">{{ log.notes }}</p>
                  }
                </div>
                <span class="text-xs text-slate-400">{{ log.createdAt | date:'short' }}</span>
              </div>
            } @empty {
              <p class="text-slate-500">No audit entries yet.</p>
            }
          </div>
        </div>
      }
    </div>
  `
})
export class ManagerComponent implements OnInit {
  private claimService = inject(ClaimService);
  roleService = inject(RoleService);
  markets = signal<Market[]>([]);
  claims = signal<Claim[]>([]);
  users = signal<UserSummary[]>([]);
  showUsers = signal<boolean>(false);
  creatingUser = signal<boolean>(false);
  togglingUserId = signal<string | null>(null);
  userError = signal<string>('');
  userSuccess = signal<string>('');
  auditLogs = signal<ClaimAuditLog[]>([]);
  selectedClaimNumber = signal<string>('');
  selectedMarket = '';
  summary = signal<AnalyticsSummary | null>(null);

  newUser: CreateUserRequest = {
    username: '',
    password: '',
    role: 'STAFF',
    fullName: ''
  };

  ngOnInit() {
    this.claimService.getAnalyticsSummary().subscribe(data => this.summary.set(data));
    this.claimService.getMarkets().subscribe(data => this.markets.set(data));
    this.loadClaims();
  }

  loadClaims() {
    const filters = this.selectedMarket ? { marketCode: this.selectedMarket } : {};
    this.claimService.getClaims(filters).subscribe(data => this.claims.set(data));
  }

  loadUsers() {
    this.claimService.getUsers().subscribe(data => this.users.set(data));
  }

  toggleUsers() {
    const next = !this.showUsers();
    this.showUsers.set(next);
    if (next && this.users().length === 0) {
      this.loadUsers();
    }
  }

  createUser() {
    this.userError.set('');
    this.userSuccess.set('');
    this.creatingUser.set(true);

    this.claimService.createUser(this.newUser).subscribe({
      next: (created) => {
        this.creatingUser.set(false);
        this.userSuccess.set(`Account "${created.username}" (${created.role}) created.`);
        this.newUser = { username: '', password: '', role: 'STAFF', fullName: '' };
        this.loadUsers();
      },
      error: (err) => {
        this.creatingUser.set(false);
        this.userError.set(err?.error?.message || 'Could not create user.');
      }
    });
  }

  toggleUserStatus(user: UserSummary) {
    this.userError.set('');
    this.userSuccess.set('');
    this.togglingUserId.set(user.id);

    this.claimService.toggleUserEnabled(user.id).subscribe({
      next: (updated) => {
        this.togglingUserId.set(null);
        this.users.update(list => list.map(item => item.id === updated.id ? updated : item));
        this.userSuccess.set(`Account "${updated.username}" is now ${updated.enabled ? 'Active' : 'Disabled'}.`);
      },
      error: (err) => {
        this.togglingUserId.set(null);
        this.userError.set(err?.error?.message || 'Failed to update account status.');
      }
    });
  }

  viewHistory(claim: Claim) {
    this.selectedClaimNumber.set(claim.claimNumber);
    this.claimService.getAuditLogs(claim.id).subscribe(data => this.auditLogs.set(data));
  }

  slaBadge(claim: Claim): { label: string; css: string } {
    if (!claim.slaDueAt || claim.status === 'SETTLED' || claim.status === 'REJECTED') {
      return { label: 'Closed', css: 'bg-slate-100 text-slate-500' };
    }
    const diffHours = (new Date(claim.slaDueAt).getTime() - Date.now()) / 36e5;
    if (diffHours < 0) {
      return { label: `OVERDUE (${Math.abs(Math.floor(diffHours))}h)`, css: 'bg-red-100 text-red-700 font-bold' };
    }
    if (diffHours <= 24) {
      return { label: `Due in ${Math.ceil(diffHours)}h`, css: 'bg-amber-100 text-amber-800 font-semibold' };
    }
    return { label: `${Math.ceil(diffHours / 24)}d left`, css: 'bg-emerald-100 text-emerald-700' };
  }

  priorityClass(priority?: string): string {
    if (priority === 'HIGH') return 'bg-red-600 text-white';
    if (priority === 'LOW') return 'bg-slate-200 text-slate-700';
    return 'bg-blue-100 text-blue-800';
  }

  badgeClass(status: string): string {
    const map: Record<string, string> = {
      SUBMITTED: 'bg-slate-100 text-slate-700',
      ASSIGNED: 'bg-blue-100 text-blue-800',
      IN_REVIEW: 'bg-indigo-100 text-indigo-800',
      PENDING_INFO: 'bg-amber-100 text-amber-800',
      APPROVED: 'bg-emerald-100 text-emerald-800',
      REJECTED: 'bg-red-100 text-red-800',
      SETTLED: 'bg-slate-800 text-white'
    };
    return map[status] || 'bg-slate-100 text-slate-700';
  }

  
}