import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the brand and no side bar when signed out', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.shell-mark')?.textContent).toContain('GaMaWorks');
    expect(el.querySelector('.side-nav')).toBeNull();
  });

  it('shows the side bar for a signed-in claimant', async () => {
    localStorage.setItem('token', 't');
    localStorage.setItem('username', 'claimant-01');
    localStorage.setItem('role', 'CLAIMANT');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.side-link')].map(a => a.textContent?.trim());
    expect(links).toEqual(['My claims', "Check a claim's status", 'About the platform']);
  });
});
