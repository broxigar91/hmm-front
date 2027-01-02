import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthResponse, UserDto } from '../models/hmm.models';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  const mockUser: UserDto = {
    id: 1,
    firstName: 'Ana',
    lastName: 'Pérez',
    email: 'ana@example.com',
    avatarUrl: null,
    roles: ['Home', 'Economy'],
    hasCompletedOnboarding: true,
  };

  const mockAuthResponse: AuthResponse = {
    accessToken: 'jwt-token-123',
    expiresAt: '2099-01-01T00:00:00.000Z',
    user: mockUser,
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('logs in, persists session in localStorage and updates signals', () => {
    let received: AuthResponse | undefined;
    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe((res) => {
      received = res;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'ana@example.com', password: 'secret' });
    req.flush(mockAuthResponse);

    expect(received).toEqual(mockAuthResponse);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.token()).toBe('jwt-token-123');
    expect(service.user()).toEqual(mockUser);
    expect(service.fullName()).toBe('Ana Pérez');
    expect(localStorage.getItem('hmm_access_token')).toBe('jwt-token-123');
    expect(localStorage.getItem('hmm_token_expires_at')).toBe(mockAuthResponse.expiresAt);
    expect(JSON.parse(localStorage.getItem('hmm_user') ?? 'null')).toEqual(mockUser);
  });

  it('registers a user, persists session and updates signals', () => {
    const payload = {
      firstName: 'Ana',
      lastName: 'Pérez',
      email: 'ana@example.com',
      password: 'secret',
    };

    let received: AuthResponse | undefined;
    service.register(payload).subscribe((res) => {
      received = res;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(mockAuthResponse);

    expect(received).toEqual(mockAuthResponse);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.token()).toBe('jwt-token-123');
    expect(service.user()).toEqual(mockUser);
    expect(localStorage.getItem('hmm_access_token')).toBe('jwt-token-123');
  });

  it('logs out, clears session and navigates to /login by default', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush(mockAuthResponse);
    expect(service.isAuthenticated()).toBe(true);

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    expect(service.token()).toBeNull();
    expect(service.user()).toBeNull();
    expect(service.fullName()).toBe('');
    expect(localStorage.getItem('hmm_access_token')).toBeNull();
    expect(localStorage.getItem('hmm_token_expires_at')).toBeNull();
    expect(localStorage.getItem('hmm_user')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/login');
  });

  it('clears session without redirecting when logout(false) is called', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush(mockAuthResponse);

    service.logout(false);

    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('hmm_access_token')).toBeNull();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('evaluates hasModule and isSuperAdmin correctly', () => {
    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush(mockAuthResponse);

    expect(service.hasModule('Home')).toBe(true);
    expect(service.hasModule('Economy')).toBe(true);
    expect(service.hasModule('Kitchen')).toBe(false);
    expect(service.isSuperAdmin()).toBe(false);
    expect(service.hasCompletedOnboarding()).toBe(true);

    const adminResponse: AuthResponse = {
      ...mockAuthResponse,
      user: { ...mockUser, roles: ['SuperAdmin'], hasCompletedOnboarding: true },
    };
    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush(adminResponse);

    expect(service.isSuperAdmin()).toBe(true);
    expect(service.hasModule('Home')).toBe(true);
    expect(service.hasModule('Economy')).toBe(true);
    expect(service.hasModule('Kitchen')).toBe(true);
  });

  it('updates module roles via PUT /api/profile/roles and persists user', () => {
    service.login({ email: 'ana@example.com', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({
      ...mockAuthResponse,
      user: { ...mockUser, roles: [], hasCompletedOnboarding: false },
    });

    const updatedUser: UserDto = {
      ...mockUser,
      roles: ['Kitchen'],
      hasCompletedOnboarding: true,
    };

    let result: UserDto | undefined;
    service.updateRoles(['Kitchen']).subscribe((user) => {
      result = user;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/profile/roles`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ roles: ['Kitchen'] });
    req.flush(updatedUser);

    expect(result).toEqual(updatedUser);
    expect(service.roles()).toEqual(['Kitchen']);
    expect(service.hasCompletedOnboarding()).toBe(true);
    expect(JSON.parse(localStorage.getItem('hmm_user') ?? 'null')).toEqual(updatedUser);
  });
});
