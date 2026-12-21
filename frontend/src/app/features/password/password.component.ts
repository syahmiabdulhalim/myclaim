import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { LogoMarkComponent } from '../../core/ui/logo-mark.component';

/** /forgot-password asks for a reset link; the link from the e-mail opens /reset-password?token=… to set a new one. */
@Component({
  selector: 'app-password',
  standalone: true,
  imports: [FormsModule, RouterLink, LogoMarkComponent],
  template: `
<div class="panel max-w-md mx-auto mt-16 p-6 space-y-5">
  <div class="flex items-center gap-3">
    <app-logo-mark [size]="40" class="text-accent" />
    <div>
      <h1 class="page-title">{{ token ? 'Choose a new password' : 'Reset your password' }}</h1>
      <p class="meta mt-1">{{ token ? 'At least 6 characters' : 'We e-mail a link to the address on your account' }}</p>
    </div>
  </div>

  @if (error()) { <div class="notice" role="alert">{{ error() }}</div> }
  @if (done()) {
    <p class="msg-good" role="status">{{ done() }}</p>
    <a routerLink="/login" class="btn btn-primary w-full">Back to sign in</a>
  } @else {
    <form (ngSubmit)="submit()" class="space-y-3">
      @if (token) {
        <input [(ngModel)]="password" name="password" type="password" placeholder="New password" required minlength="6"
          aria-label="New password" autocomplete="new-password" class="field" />
      } @else {
        <input [(ngModel)]="username" name="username" placeholder="Username" required
          aria-label="Username" autocomplete="username" class="field" />
      }
      <button type="submit" [disabled]="busy()" [attr.aria-busy]="busy()" class="btn btn-primary w-full">
        {{ busy() ? 'Sending…' : (token ? 'Set password' : 'Send reset link') }}
      </button>
    </form>
    <a routerLink="/login" class="meta link-btn">Back to sign in</a>
  }
</div>`
})
export class PasswordComponent {
  private auth = inject(AuthService);
  readonly token = inject(ActivatedRoute).snapshot.queryParamMap.get('token');

  username = '';
  password = '';
  busy = signal(false);
  error = signal('');
  done = signal('');

  submit() {
    if (this.busy()) return;
    this.error.set('');
    if (this.token && this.password.length < 6) { this.error.set('Password must be at least 6 characters'); return; }
    this.busy.set(true);
    const call = this.token ? this.auth.reset(this.token, this.password) : this.auth.forgot(this.username.trim());
    call.subscribe({
      next: r => { this.busy.set(false); this.done.set(r.message); },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(e.error?.message || 'Something went wrong. Try again');
      }
    });
  }
}
