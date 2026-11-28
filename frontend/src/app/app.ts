import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { RoleService } from './core/services/role.service';
import { UserRole } from './core/models/claim.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <nav class="bg-slate-900 text-white shadow-sm">
      <div class="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
        <div class="flex items-center gap-3">
          <span class="font-bold text-lg tracking-tight">APAC Claims Platform</span>
          <span class="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
            {{ roleService.currentUserId() }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          @for (r of roles; track r) {
            <button
              (click)="selectRole(r)"
              [class]="roleService.currentRole() === r
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'"
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer">
              {{ r }}
            </button>
          }
        </div>
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-6 py-8">
      <router-outlet />
    </main>
  `
})
export class App {
  roleService = inject(RoleService);
  private router = inject(Router);
  roles: UserRole[] = ['CLAIMANT', 'STAFF', 'MANAGER'];

  selectRole(role: UserRole) {
    this.roleService.switchRole(role);
    this.router.navigate([role.toLowerCase()]);
  }
}