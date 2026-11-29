import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="max-w-md mx-auto mt-16 bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-5">
      <div>
        <h2 class="text-2xl font-bold text-slate-900">Sign In</h2>
        <p class="text-sm text-slate-500">APAC Claims Platform</p>
      </div>

      @if (error()) {
        <div class="p-3 bg-red-50 border border-red-300 text-red-700 text-sm rounded-md">{{ error() }}</div>
      }

      <form (ngSubmit)="submit()" class="space-y-3">
        <input [(ngModel)]="username" name="username" placeholder="Username" required
          class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />
        <input [(ngModel)]="password" name="password" type="password" placeholder="Password" required
          class="w-full px-3 py-2 border border-slate-300 rounded-md text-sm" />
        <button type="submit"
          class="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-md text-sm cursor-pointer">
          Login
        </button>
      </form>

      <div class="pt-3 border-t border-slate-100 space-y-2">
        <p class="text-xs font-semibold text-slate-500 uppercase">Quick Fill Demo Accounts</p>
        <div class="flex gap-2">
          <button type="button" (click)="fill('claimant-01')" class="flex-1 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">Claimant</button>
          <button type="button" (click)="fill('officer-my-01')" class="flex-1 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">Staff</button>
          <button type="button" (click)="fill('manager-01')" class="flex-1 py-1.5 text-xs bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">Manager</button>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = '';
  password = '';
  error = signal('');

  fill(user: string) {
    this.username = user;
    this.password = 'password123';
  }

  submit() {
    this.error.set('');
    this.auth.login(this.username, this.password).subscribe({
      next: res => this.router.navigate([res.role.toLowerCase()]),
      error: () => this.error.set('Invalid username or password')
    });
  }
}