import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <nav class="bg-slate-900 text-white shadow-sm">
      <div class="max-w-6xl mx-auto px-6 py-3.5 flex items-center justify-between">
        <span class="font-bold text-lg tracking-tight">APAC Claims Platform</span>
        @if (auth.isLoggedIn()) {
          <div class="flex items-center gap-3">
            <span class="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-200 border border-slate-700">
              {{ auth.username() }} ({{ auth.role() }})
            </span>
            <button (click)="auth.logout()"
              class="px-3 py-1.5 rounded-md text-xs font-semibold bg-red-600 hover:bg-red-700 cursor-pointer">
              Logout
            </button>
          </div>
        }
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-6 py-8">
      <router-outlet />
    </main>
  `
})
export class App {
  auth = inject(AuthService);
}