import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ClaimService } from '../../core/services/claim.service';
import { RoleService } from '../../core/services/role.service';
import { CreateUserRequest, UserSummary, codeLabel } from '../../core/models/claim.model';
import { IconButtonComponent } from '../../core/ui/icon-button.component';
import { IconComponent } from '../../core/ui/icon.component';
import { TableCardComponent } from '../../core/ui/table-card.component';

/** Manager's account directory: add people and switch their access on or off. */
import { TableStateComponent } from '../../core/ui/table-state.component';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [FormsModule, DatePipe, IconButtonComponent, IconComponent, TableCardComponent, TableStateComponent],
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
  togglingUserId = signal<string | null>(null);
  userError = signal('');
  userSuccess = signal('');
  newUser: CreateUserRequest = { username: '', password: '', role: 'STAFF', fullName: '' };

  shown = computed(() => {
    const q = this.q().trim().toLowerCase();
    return this.users().filter(u => (!this.role() || u.role === this.role()) &&
      (!q || u.username.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q)));
  });

  ngOnInit() { this.loadUsers(); }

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
    this.api.createUser(this.newUser).subscribe({
      next: created => {
        this.creatingUser.set(false);
        this.userSuccess.set(`Added ${created.username} as ${codeLabel(created.role).toLowerCase()}`);
        this.newUser = { username: '', password: '', role: 'STAFF', fullName: '' };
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
