import { inject } from '@angular/core';
import { CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { SessionService } from './session.service';

// Chaque garde attend la reprise de session du démarrage (`SessionService.ready`), lancée sans
// bloquer le premier affichage : une page protégée ouverte directement ne renvoie pas à tort
// vers la connexion.

function toLogin(router: Router, state: RouterStateSnapshot): UrlTree {
  return router.createUrlTree(['/auth/connexion'], { queryParams: { returnUrl: state.url } });
}

/** Réservé aux utilisateurs connectés ; sinon connexion, puis retour à la page demandée. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  await session.ready();
  return session.isAuthenticated() ? true : toLogin(router, state);
};

/** Pages de connexion et d'inscription : inutiles une fois connecté. */
export const guestGuard: CanActivateFn = async () => {
  const session = inject(SessionService);
  const router = inject(Router);
  await session.ready();
  return session.isAuthenticated() ? router.createUrlTree(['/']) : true;
};

/** Back-office : connexion d'abord, puis rôle Manager (sinon retour à l'accueil). */
export const managerGuard: CanActivateFn = async (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  await session.ready();
  if (!session.isAuthenticated()) {
    return toLogin(router, state);
  }
  return session.isManager() ? true : router.createUrlTree(['/']);
};
