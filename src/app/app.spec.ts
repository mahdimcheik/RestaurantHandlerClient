import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { envelope } from './shared/testing';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideServiceWorker('ngsw-worker.js', { enabled: false }),
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('n’affiche le pied de page qu’après la première navigation', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-site-footer')).toBeNull();
  });

  it('should render main and footer', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    // Le pied de page charge le nom et les coordonnées du restaurant.
    TestBed.inject(HttpTestingController)
      .match(() => true)
      .forEach((request) =>
        request.flush(envelope({ tradeName: 'Chez Nino', hours: [], upcomingClosures: [] })),
      );
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('main#contenu')).toBeTruthy();
    expect(el.querySelector('app-site-footer footer')?.textContent).toContain('Chez Nino');
    expect(el.querySelector('app-site-footer app-theme-switcher')).toBeNull();
    expect(el.querySelector('app-site-footer a[href="/#contact"]')).not.toBeNull();
    expect(el.querySelector('app-site-footer a[href*="instagram"]')).toBeNull();
  });
});
