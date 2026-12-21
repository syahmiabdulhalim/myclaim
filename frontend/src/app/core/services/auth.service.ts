import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, finalize, shareReplay, tap } from 'rxjs';
import { UserRole } from '../models/claim.model';
import { environment } from '../../../environments/environment';

export interface SessionInfo {
  username: string;
  role: UserRole;
  fullName: string;
}

/**
 * The session itself lives in HttpOnly cookies that this code cannot read. What is kept here, and in
 * localStorage so a reload remembers it, is only who is signed in, to draw the right screens.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  username = signal<string>(localStorage.getItem('username') || '');
  role = signal<UserRole | null>((localStorage.getItem('role') as UserRole) || null);

  private renewing: Observable<SessionInfo> | null = null;

  login(username: string, password: string) {
    return this.http.post<SessionInfo>(`${this.baseUrl}/login`, { username, password }).pipe(tap(s => this.remember(s)));
  }

  /** One renewal at a time: every request that failed while it runs waits for the same one. */
  refresh(): Observable<SessionInfo> {
    this.renewing ??= this.http.post<SessionInfo>(`${this.baseUrl}/refresh`, {}).pipe(
      tap(s => this.remember(s)),
      finalize(() => (this.renewing = null)),
      shareReplay(1)
    );
    return this.renewing;
  }

  logout() {
    this.http.post(`${this.baseUrl}/logout`, {}).subscribe({ error: () => {} });
    this.endSession();
  }

  /** Forgets the user here, without telling the server: used when the server already ended the session. */
  endSession() {
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    localStorage.removeItem('token');
    this.username.set('');
    this.role.set(null);
    this.router.navigate(['/login']);
  }

  forgot(username: string) {
    return this.http.post<{ message: string }>(`${this.baseUrl}/forgot`, { username });
  }

  reset(token: string, password: string) {
    return this.http.post<{ message: string }>(`${this.baseUrl}/reset`, { token, password });
  }

  isLoggedIn(): boolean {
    return !!this.role();
  }

  private remember(s: SessionInfo) {
    localStorage.removeItem('token');
    localStorage.setItem('username', s.username);
    localStorage.setItem('role', s.role);
    this.username.set(s.username);
    this.role.set(s.role);
  }
}
