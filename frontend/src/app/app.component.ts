import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { RoleService } from './core/services/role.service';
import { UserRole } from './core/models/claim.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <nav style="display:flex; justify-content:space-between; align-items:center; padding:12px 24px; background:#0f172a; color:#fff;">
      <strong>APAC Claims Platform</strong>
      <div style="display:flex; gap:8px; align-items:center;">
        <span style="font-size:13px; opacity:0.8;">User: {{ roleService.currentUserId() }}</span>
        @for (r of roles; track r) {
          <button
            (click)="selectRole(r)"
            [style.background]="roleService.currentRole() === r ? '#2563eb' : '#334155'"
            style="color:#fff; border:none; padding:6px 12px; border-radius:6px; cursor:pointer;">
            {{ r }}
          </button>
        }
      </div>
    </nav>
    <main style="padding:24px; max-width:1100px; margin:0 auto; font-family:sans-serif;">
      <router-outlet />
    </main>
  `
})
export class AppComponent {
  roleService = inject(RoleService);
  private router = inject(Router);
  roles: UserRole[] = ['CLAIMANT', 'STAFF', 'MANAGER'];

  selectRole(role: UserRole) {
    this.roleService.switchRole(role);
    this.router.navigate([role.toLowerCase()]);
  }
}