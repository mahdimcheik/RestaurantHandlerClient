import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { SessionService } from './session.service';

const withToken = (request: HttpRequest<unknown>, token: string) =>
  request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/**
 * Ajoute le jeton d'accès aux appels de l'API. Sur un 401 d'une requête authentifiée,
 * renouvelle le jeton une fois puis rejoue ; sinon renvoie vers l'écran de connexion.
 * Pendant la reprise de session du démarrage, un appel de l'API attend sa fin pour partir avec
 * le jeton.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const api = request.url.startsWith('/api/');
  // Le renouvellement passe par le cookie : ni jeton, ni attente, ni nouvel essai (il
  // s'attendrait lui-même).
  const renewal = request.url.endsWith('/auth/refresh-token');

  if (api && !renewal && session.restoring()) {
    return from(session.ready()).pipe(switchMap(() => send(request)));
  }
  return send(request);

  function send(request: HttpRequest<unknown>) {
    const token = session.accessToken();
    if (!token || !api || renewal) {
      return next(request);
    }

    return next(withToken(request, token)).pipe(
      catchError((error: unknown) => {
        if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
          return throwError(() => error);
        }
        return session.refresh().pipe(
          catchError(() => {
            session.clear();
            void router.navigate(['/auth/connexion'], {
              queryParams: { returnUrl: router.url },
            });
            return throwError(() => error);
          }),
          switchMap((renewed) => next(withToken(request, renewed))),
        );
      }),
    );
  }
};
