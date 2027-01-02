import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { UserDto } from '../../core/models/hmm.models';
import { AuthService } from '../../core/services/auth.service';
import { OnboardingPage } from './onboarding.page';

describe('OnboardingPage', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [OnboardingPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('renders the 3 module checkboxes', async () => {
    const fixture = TestBed.createComponent(OnboardingPage);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#onboarding-module-Home')).toBeTruthy();
    expect(compiled.querySelector('#onboarding-module-Economy')).toBeTruthy();
    expect(compiled.querySelector('#onboarding-module-Kitchen')).toBeTruthy();
  });

  it('submits selected modules to PUT /api/profile/roles and navigates to /dashboard', async () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(OnboardingPage);
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const homeCheckbox = compiled.querySelector('#onboarding-module-Home') as HTMLInputElement;
    const economyCheckbox = compiled.querySelector('#onboarding-module-Economy') as HTMLInputElement;
    homeCheckbox.click();
    economyCheckbox.click();
    fixture.detectChanges();

    const form = compiled.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const req = httpMock.expectOne(`${environment.apiUrl}/profile/roles`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.roles.sort()).toEqual(['Economy', 'Home']);

    const updatedUser: UserDto = {
      id: 1,
      firstName: 'Ana',
      lastName: 'Pérez',
      email: 'ana@example.com',
      avatarUrl: null,
      roles: ['Home', 'Economy'],
      hasCompletedOnboarding: true,
    };
    req.flush(updatedUser);
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledWith('/dashboard');
  });
});
