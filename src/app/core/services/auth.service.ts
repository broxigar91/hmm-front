import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  AvatarResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UserDto,
} from '../models/hmm.models';

const TOKEN_STORAGE_KEY = 'hmm_access_token';
const EXPIRES_STORAGE_KEY = 'hmm_token_expires_at';
const USER_STORAGE_KEY = 'hmm_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = environment.apiUrl;

  private readonly tokenSignal = signal<string | null>(this.readStoredToken());
  private readonly userSignal = signal<UserDto | null>(this.readStoredUser());

  readonly token = this.tokenSignal.asReadonly();
  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenSignal()));
  readonly fullName = computed(() => {
    const u = this.userSignal();
    return u ? `${u.firstName} ${u.lastName}`.trim() : '';
  });

  login(payload: LoginRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/auth/login`, payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  register(payload: RegisterRequest): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/auth/register`, payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  loadMe(): Observable<UserDto> {
    return this.http.get<UserDto>(`${this.baseUrl}/profile`).pipe(
      tap((user) => {
        this.userSignal.set(user);
        this.safeSetItem(USER_STORAGE_KEY, JSON.stringify(user));
      }),
    );
  }

  updateProfile(payload: UpdateProfileRequest): Observable<UserDto> {
    return this.http.put<UserDto>(`${this.baseUrl}/profile`, payload).pipe(
      tap((user) => {
        this.userSignal.set(user);
        this.safeSetItem(USER_STORAGE_KEY, JSON.stringify(user));
      }),
    );
  }

  changePassword(payload: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/profile/password`, payload);
  }

  uploadAvatar(file: File): Observable<AvatarResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<AvatarResponse>(`${this.baseUrl}/profile/avatar`, formData).pipe(
      tap(({ avatarUrl }) => {
        this.patchUser({ avatarUrl });
      }),
    );
  }

  deleteAvatar(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/profile/avatar`).pipe(
      tap(() => {
        this.patchUser({ avatarUrl: null });
      }),
    );
  }

  clearSession(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    this.safeRemoveItem(TOKEN_STORAGE_KEY);
    this.safeRemoveItem(EXPIRES_STORAGE_KEY);
    this.safeRemoveItem(USER_STORAGE_KEY);
  }

  logout(redirect = true): void {
    this.clearSession();
    if (redirect) {
      void this.router.navigateByUrl('/login');
    }
  }

  private persistSession(res: AuthResponse): void {
    this.tokenSignal.set(res.accessToken);
    this.userSignal.set(res.user);
    this.safeSetItem(TOKEN_STORAGE_KEY, res.accessToken);
    this.safeSetItem(EXPIRES_STORAGE_KEY, res.expiresAt);
    this.safeSetItem(USER_STORAGE_KEY, JSON.stringify(res.user));
  }

  private patchUser(patch: Partial<UserDto>): void {
    const current = this.userSignal();
    if (!current) return;
    const updated = { ...current, ...patch };
    this.userSignal.set(updated);
    this.safeSetItem(USER_STORAGE_KEY, JSON.stringify(updated));
  }

  private readStoredToken(): string | null {
    const token = this.safeGetItem(TOKEN_STORAGE_KEY);
    if (!token) return null;

    const expiresAt = this.safeGetItem(EXPIRES_STORAGE_KEY);
    if (expiresAt) {
      const expiresMs = Date.parse(expiresAt);
      if (!Number.isNaN(expiresMs) && expiresMs <= Date.now()) {
        this.safeRemoveItem(TOKEN_STORAGE_KEY);
        this.safeRemoveItem(EXPIRES_STORAGE_KEY);
        this.safeRemoveItem(USER_STORAGE_KEY);
        return null;
      }
    }

    return token;
  }

  private readStoredUser(): UserDto | null {
    const raw = this.safeGetItem(USER_STORAGE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserDto;
    } catch {
      return null;
    }
  }

  private safeGetItem(key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private safeSetItem(key: string, value: string): void {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Ignorar si storage está bloqueado o lleno
    }
  }

  private safeRemoveItem(key: string): void {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Ignorar si storage está bloqueado
    }
  }
}
