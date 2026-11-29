import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { UserRole } from '../models/claim.model';

export interface LoginResponse {
  token: string;
  username: string;
  role: UserRole;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private baseUrl = 'http://localhost:8081/api/v1/auth';

  token = signal<string | null>(localStorage.getItem('token'));
  username = signal<string>(localStorage.getItem('username') || '');
  role = signal<UserRole | null>((localStorage.getItem('role') as UserRole) || null);

  login(username: string, password: string) {
    return this.http.post<LoginResponse>(`${this.baseUrl}/login`, { username, password }).pipe(
      tap(res => {
        localStorage.setItem('token', res.token);
        localStorage.setItem('username', res.username);
        localStorage.setItem('role', res.role);
        this.token.set(res.token);
        this.username.set(res.username);
        this.role.set(res.role);
      })
    );
  }

  logout() {
    localStorage.clear();
    this.token.set(null);
    this.username.set('');
    this.role.set(null);
    this.router.navigate(['/login']);
  }

  isLoggedIn(): boolean {
    return !!this.token();
  }
}