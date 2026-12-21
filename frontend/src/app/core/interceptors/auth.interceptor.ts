import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Sends the session cookies with every API call. A 401 means the short access token ran out: renew it once and
 * repeat the call. If renewing fails, the call is still repeated, since another tab may have renewed the cookies;
 * only a second 401 ends the session here.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const sent = req.clone({ withCredentials: true });
  if (req.url.startsWith(auth.baseUrl)) return next(sent);

  const unauthorized = (e: unknown) => e instanceof HttpErrorResponse && e.status === 401;
  return next(sent).pipe(
    catchError(e => {
      if (!unauthorized(e) || !auth.isLoggedIn()) return throwError(() => e);
      return auth.refresh().pipe(
        catchError(() => of(null)),
        switchMap(() => next(sent)),
        catchError(again => {
          if (unauthorized(again)) auth.endSession();
          return throwError(() => again);
        })
      );
    })
  );
};
