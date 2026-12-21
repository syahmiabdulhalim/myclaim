import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { IconComponent, IconName } from '../core/ui/icon.component';

interface NavItem { link: string; label: string; icon: IconName }

/** The left bar: the places a role can go. The route guards enforce the same list. */
@Component({
  selector: 'app-side-nav',
  standalone: true,
  imports: [RouterLink, IconComponent],
  host: { class: 'side-nav', role: 'navigation', 'aria-label': 'Main' },
  template: `
    <p class="side-label">Workspace</p>
    <ul class="side-list">
      @for (item of nav(); track item.link) {
        <li>
          <a [routerLink]="item.link" [class.is-active]="isActive(item.link)"
            [attr.aria-current]="isActive(item.link) ? 'page' : null" class="side-link">
            <app-icon [name]="item.icon" />{{ item.label }}
          </a>
        </li>
      }
    </ul>
    <p class="side-label">Help</p>
    <ul class="side-list">
      <li>
        <a routerLink="/status" [class.is-active]="isActive('/status')" [attr.aria-current]="isActive('/status') ? 'page' : null" class="side-link">
          <app-icon name="view" />Check a claim's status
        </a>
      </li>
      <li>
        <a routerLink="/" [class.is-active]="isActive('/')" [attr.aria-current]="isActive('/') ? 'page' : null" class="side-link">
          <app-icon name="info" />About the platform
        </a>
      </li>
    </ul>`
})
export class SideNavComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private url = toSignal(this.router.events.pipe(
    filter(e => e instanceof NavigationEnd), map(e => (e as NavigationEnd).urlAfterRedirects)), { initialValue: this.router.url });

  readonly nav = computed<NavItem[]>(() => ({
    CLAIMANT: [{ link: '/claimant', label: 'My claims', icon: 'file' as IconName }],
    STAFF: [{ link: '/staff', label: 'Claims queue', icon: 'queue' as IconName }],
    MANAGER: [
      { link: '/manager', label: 'Overview', icon: 'dashboard' as IconName },
      { link: '/staff', label: 'Claims queue', icon: 'queue' as IconName },
      { link: '/manager/users', label: 'Users', icon: 'users' as IconName },
    ],
  }[this.auth.role() ?? 'CLAIMANT']));

  /** A claim's file belongs to the list it was opened from: the role's first place stays lit there. */
  isActive(link: string): boolean {
    const path = this.url().split(/[?#]/)[0];
    if (path === link) return true;
    return path.startsWith('/claims/') && link === this.nav()[0].link;
  }
}
