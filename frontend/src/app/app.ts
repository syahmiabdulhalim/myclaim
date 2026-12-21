import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { AppHeaderComponent } from './layout/app-header.component';
import { SideNavComponent } from './layout/side-nav.component';
import { IconComponent } from './core/ui/icon.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AppHeaderComponent, SideNavComponent, IconComponent],
  templateUrl: './app.html'
})
export class App {
  auth = inject(AuthService);
  online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);

  constructor() {
    const update = () => this.online.set(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    });
  }
}
