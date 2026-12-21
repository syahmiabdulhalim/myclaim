import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { CreateUserRequest, Market, UserSummary, codeLabel } from '../../core/models/claim.model';
import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { ModalComponent } from '../../core/ui/modal.component';
import { IconComponent } from '../../core/ui/icon.component';
import { TableCardComponent } from '../../core/ui/table-card.component';

/** Manager's account directory: add people and switch their access on or off. */
import { TableStateComponent } from '../../core/ui/table-state.component';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [FormsModule, DatePipe, IconButtonComponent, IconComponent, TableCardComponent, TableStateComponent, ModalComponent],
  templateUrl: './users.component.html'
})
export class UsersComponent implements OnInit {
  readonly codeLabel = codeLabel;
  private api = inject(ClaimService);
  roleService = inject(RoleService);

  users = signal<UserSummary[]>([]);
  loading = signal(true);
  loadError = signal(false);
  q = signal('');
  role = signal('');
  creatingUser = signal(false);
  addOpen = signal(false);

  openAdd() {
    this.userError.set('');
    this.userSuccess.set('');
    this.addOpen.set(true);
  }
  togglingUserId = signal<string | null>(null);
  userError = signal('');
  userSuccess = signal('');
  newUser: CreateUserRequest = { username: '', password: '', role: 'STAFF', fullName: '', email: '', marketCodes: [] };
  markets = signal<Market[]>([]);
  // The account whose markets are being edited, and the ticked codes.
  editing = signal<UserSummary | null>(null);
  editCodes: string[] = [];
  savingMarkets = signal(false);

  marketsLabel(u: UserSummary): string {
    return u.role === 'CLAIMANT' ? '—' : u.marketCodes.length ? u.marketCodes.join(', ') : 'All';
  }

  /** Ticks or unticks a market in place, so the checkbox list can bind straight to the array. */
  toggleCode(codes: string[], code: string, on: boolean) {
    const i = codes.indexOf(code);
    if (on && i < 0) codes.push(code);
    if (!on && i >= 0) codes.splice(i, 1);
  }

  editMarkets(u: UserSummary) {
    this.userError.set('');
    this.userSuccess.set('');
    this.editCodes = [...u.marketCodes];
    this.editing.set(u);
  }

  saveMarkets() {
    const u = this.editing();
    if (!u || this.savingMarkets()) return;
    this.savingMarkets.set(true);
    this.api.setUserMarkets(u.id, this.editCodes).subscribe({
      next: updated => {
        this.savingMarkets.set(false);
        this.editing.set(null);
        this.users.update(list => list.map(item => item.id === updated.id ? updated : item));
        this.userSuccess.set(`${updated.username} now works in ${this.marketsLabel(updated) === 'All' ? 'every market' : this.marketsLabel(updated)}`);
      },
      error: err => {
        this.savingMarkets.set(false);
        this.userError.set(err?.error?.message || 'Could not change the markets');
      }
    });
  }

  shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.users().filter(u => (!this.role() || u.role === this.role()) &&
      (!q || u.username.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q) || (u.email ?? '').toLowerCase().includes(q)));
  });

  ngOnInit() {
    this.loadUsers();
    this.api.getMarkets().subscribe(m => this.markets.set(m));
  }

  loadUsers() {
    // Skeleton on the first load only: a refresh keeps the rows on screen until the new ones arrive.
    if (!this.users().length) this.loading.set(true);
    this.loadError.set(false);
    this.api.getUsers().subscribe({
      next: data => { this.users.set(data); this.loading.set(false); },
      error: () => { this.loadError.set(true); this.loading.set(false); }
    });
  }

  value(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  createUser() {
    if (this.creatingUser()) return;
    this.userError.set('');
    this.userSuccess.set('');
    this.creatingUser.set(true);
    // Claimants are scoped by ownership, so a market list on one would mean nothing.
    const marketCodes = this.newUser.role === 'CLAIMANT' ? [] : this.newUser.marketCodes;
    this.api.createUser({ ...this.newUser, marketCodes }).subscribe({
      next: created => {
        this.creatingUser.set(false);
        this.userSuccess.set(`Added ${created.username} as ${codeLabel(created.role).toLowerCase()}`);
        this.addOpen.set(false);
        this.newUser = { username: '', password: '', role: 'STAFF', fullName: '', email: '', marketCodes: [] };
        this.loadUsers();
      },
      error: err => {
        this.creatingUser.set(false);
        this.userError.set(err?.error?.message || 'Could not add the user');
      }
    });
  }

  toggleUserStatus(user: UserSummary) {
    this.userError.set('');
    this.userSuccess.set('');
    this.togglingUserId.set(user.id);
    this.api.toggleUserEnabled(user.id).subscribe({
      next: updated => {
        this.togglingUserId.set(null);
        this.users.update(list => list.map(item => item.id === updated.id ? updated : item));
        this.userSuccess.set(`${updated.username} is now ${updated.enabled ? 'active' : 'disabled'}`);
      },
      error: err => {
        this.togglingUserId.set(null);
        this.userError.set(err?.error?.message || 'Could not change the account');
      }
    });
  }
}
