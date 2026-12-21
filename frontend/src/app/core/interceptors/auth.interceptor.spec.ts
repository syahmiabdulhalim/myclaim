import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from '../services/auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctl: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('username', 'staff-01');
    localStorage.setItem('role', 'STAFF');
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'login', children: [] }]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    ctl = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  it('sends cookies, renews once on 401 for two calls, and repeats both', () => {
    const got: string[] = [];
    http.get<string>('/api/v1/claims').subscribe(v => got.push(v));
    http.get<string>('/api/v1/analytics').subscribe(v => got.push(v));

    const first = ctl.expectOne('/api/v1/claims');
    expect(first.request.withCredentials).toBe(true);
    first.flush(null, { status: 401, statusText: 'Unauthorized' });
    ctl.expectOne('/api/v1/analytics').flush(null, { status: 401, statusText: 'Unauthorized' });

    const renew = ctl.match(`${auth.baseUrl}/refresh`);
    expect(renew.length).toBe(1);
    renew[0].flush({ username: 'staff-01', role: 'STAFF', fullName: 'S' });

    ctl.expectOne('/api/v1/claims').flush('a');
    ctl.expectOne('/api/v1/analytics').flush('b');
    expect(got.sort()).toEqual(['a', 'b']);
  });

  it('ends the session when the repeat is refused too', () => {
    http.get('/api/v1/claims').subscribe({ error: () => {} });
    ctl.expectOne('/api/v1/claims').flush(null, { status: 401, statusText: 'Unauthorized' });
    ctl.expectOne(`${auth.baseUrl}/refresh`).flush(null, { status: 401, statusText: 'Unauthorized' });
    ctl.expectOne('/api/v1/claims').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('role')).toBeNull();
  });

  it('passes a 403 through without renewing', () => {
    let status = 0;
    http.get('/api/v1/claims').subscribe({ error: e => (status = e.status) });
    ctl.expectOne('/api/v1/claims').flush(null, { status: 403, statusText: 'Forbidden' });
    ctl.expectNone(`${auth.baseUrl}/refresh`);
    expect(status).toBe(403);
  });
});
