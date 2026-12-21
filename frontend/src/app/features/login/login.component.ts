import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

import { LogoMarkComponent } from '../../core/ui/logo-mark.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, LogoMarkComponent],
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  username = '';
  password = '';
  error = signal('');
  busy = signal(false);

  fill(user: string) {
    this.username = user;
    this.password = 'password123';
  }

  submit() {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    this.auth.login(this.username, this.password).subscribe({
      next: res => this.router.navigate([res.role.toLowerCase()]),
      error: () => { this.busy.set(false); this.error.set('Wrong username or password'); }
    });
  }
}