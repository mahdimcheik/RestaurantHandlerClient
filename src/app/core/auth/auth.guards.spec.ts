import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { authGuard, guestGuard, managerGuard } from './auth.guards';
import { safeReturnUrl } from './return-url';
import { SessionService } from './session.service';

describe('gardes d’authentification', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/commandes' } as RouterStateSnapshot;
  let authenticated = false;
  let manager = false;
  let pending: Promise<void> = Promise.resolve();

  beforeEach(() => {
    authenticated = false;
    manager = false;
    pending = Promise.resolve();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        {
          provide: SessionService,
          useValue: {
            isAuthenticated: () => authenticated,
            isManager: () => manager,
            ready: () => pending,
          },
        },
      ],
    });
  });

  it('authGuard renvoie un visiteur vers la connexion avec la page demandée', async () => {
    const result = (await TestBed.runInInjectionContext(() => authGuard(route, state))) as UrlTree;
    expect(result.toString()).toBe('/auth/connexion?returnUrl=%2Fcommandes');
  });

  it('authGuard laisse passer un utilisateur connecté', async () => {
    authenticated = true;
    expect(await TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(true);
  });

  it('guestGuard renvoie un utilisateur connecté à l’accueil', async () => {
    authenticated = true;
    const result = (await TestBed.runInInjectionContext(() => guestGuard(route, state))) as UrlTree;
    expect(result.toString()).toBe('/');
  });
  it('managerGuard renvoie un visiteur vers la connexion', async () => {
    const result = (await TestBed.runInInjectionContext(() =>
      managerGuard(route, state),
    )) as UrlTree;
    expect(result.toString()).toBe('/auth/connexion?returnUrl=%2Fcommandes');
  });

  it('managerGuard renvoie un client connecté à l’accueil', async () => {
    authenticated = true;
    const result = (await TestBed.runInInjectionContext(() =>
      managerGuard(route, state),
    )) as UrlTree;
    expect(result.toString()).toBe('/');
  });

  it('managerGuard laisse passer un Manager', async () => {
    authenticated = true;
    manager = true;
    expect(await TestBed.runInInjectionContext(() => managerGuard(route, state))).toBe(true);
  });
});

describe('gardes pendant la reprise de session', () => {
  it('attendent la fin de la reprise avant de décider', async () => {
    let finish!: () => void;
    let authenticated = false;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: SessionService,
          useValue: {
            isAuthenticated: () => authenticated,
            isManager: () => false,
            ready: () => new Promise<void>((resolve) => (finish = resolve)),
          },
        },
      ],
    });
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url: '/commandes' } as RouterStateSnapshot),
    );
    authenticated = true;
    finish();
    expect(await result).toBe(true);
  });
});

describe('safeReturnUrl', () => {
  it('n’accepte que les chemins internes', () => {
    expect(safeReturnUrl('/commander?x=1')).toBe('/commander?x=1');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('/\\evil.example')).toBe('/');
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
  });
});
