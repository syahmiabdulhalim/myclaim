import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { codeLabel } from '../core/models/claim.model';
import { IconComponent } from '../core/ui/icon.component';
import { LogoMarkComponent } from '../core/ui/logo-mark.component';

/** The green bar on every screen: the name, who is signed in, and the way out. */
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, IconComponent, LogoMarkComponent],
  host: { class: 'shell-bar' },
  template: `
    <div class="shell-inner" [class.is-wide]="auth.isLoggedIn()">
      <a routerLink="/" class="shell-mark whitespace-nowrap" aria-label="GaMaWorks Insurance, home">
        <app-logo-mark />
        <span>GaMaWorks <span class="shell-mark-sub">Insurance</span></span>
      </a>
      @if (auth.isLoggedIn()) {
        <div class="flex items-center gap-3">
          <span class="shell-user hidden sm:inline-flex">
            <span class="avatar" aria-hidden="true">{{ initials() }}</span>
            {{ auth.username() }}, {{ codeLabel(auth.role() || '') }}
          </span>
          <button type="button" (click)="auth.logout()" class="btn btn-sm btn-quiet">
            <app-icon name="logout" [size]="16" /> Sign out
          </button>
        </div>
      } @else {
        <div class="flex items-center gap-3">
          <a routerLink="/status" class="shell-link">Check a claim</a>
          <a routerLink="/login" class="btn btn-sm btn-quiet">Sign in</a>
        </div>
      }
    </div>`
})
export class AppHeaderComponent {
  auth = inject(AuthService);
  readonly codeLabel = codeLabel;
  initials() {
    // Account names look like staff-01: the letters say who, the number does not.
    return this.auth.username().replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase();
  }
}
