import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap, catchError, map, switchMap } from 'rxjs/operators';
import { Observable, throwError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { isProcurementRole } from '../constants/role.constants';

export interface UserProfile {
  id: number;
  user_code: string;
  full_name?: string;
  username: string;
  email: string;
  role: string;
  role_id?: number | null;
  role_code?: string | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
}

export interface LoginResponse {
  token: string;
  user: UserProfile;
}

export interface MyPermissionsResponse {
  role_id: number | null;
  role_name: string | null;
  role_code?: string | null;
  role_status?: string | null;
  permissions: string[];
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiBaseUrl}/auth`;

  currentUser = signal<UserProfile | null>(null);
  token = signal<string | null>(null);
  permissions = signal<string[]>([]);
  private permissionsReady = signal(false);

  constructor() {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    const savedPermissions = localStorage.getItem('permissions');

    try {
      if (savedToken && savedUser) {
        this.token.set(savedToken);
        this.currentUser.set(JSON.parse(savedUser));
      }
      if (savedPermissions) {
        const parsed = JSON.parse(savedPermissions);
        if (Array.isArray(parsed)) {
          this.permissions.set(parsed);
          if (parsed.length > 0) {
            this.permissionsReady.set(true);
          }
        }
      }
      if (savedToken && savedUser) {
        this.loadPermissionsFromApi().subscribe();
      }
    } catch {
      this.clearLocalSession();
    }
  }

  isLoggedIn(): boolean {
    const currentToken = this.token();
    if (!currentToken) return false;
    // We consider them logged in if they have a token, even if expired, 
    // because the interceptor will attempt to refresh it.
    return true;
  }

  isTokenExpired(token: string): boolean {
    if (!token) return true;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      // Add a 10 second buffer to prevent edge cases
      return payload.exp ? (Math.floor(Date.now() / 1000) >= payload.exp - 10) : false;
    } catch (e) {
      return true;
    }
  }

  login(credentials: { username: string; password: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials, { withCredentials: true }).pipe(
      tap(res => {
        this.token.set(res.token);
        this.currentUser.set(res.user);
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
      }),
      switchMap(res => this.loadPermissionsFromApi().pipe(map(() => res)))
    );
  }

  ensurePermissionsLoaded(): Observable<boolean> {
    if (!this.isLoggedIn()) {
      return of(false);
    }

    if (this.permissions().length > 0 && this.permissionsReady()) {
      return of(true);
    }

    return this.loadPermissionsFromApi().pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  loadPermissionsFromApi(): Observable<string[]> {
    return this.http.get<MyPermissionsResponse>(`${this.apiUrl}/me/permissions`).pipe(
      map(res => res.permissions ?? []),
      tap(permissions => {
        this.permissions.set(permissions);
        this.permissionsReady.set(true);
        localStorage.setItem('permissions', JSON.stringify(permissions));
      }),
      catchError(() => {
        this.permissions.set([]);
        this.permissionsReady.set(true);
        localStorage.setItem('permissions', JSON.stringify([]));
        return of([]);
      })
    );
  }

  refreshToken(): Observable<{ token: string }> {
    return this.http.post<{ token: string }>(`${this.apiUrl}/refresh`, {}, { withCredentials: true }).pipe(
      tap(res => {
        this.token.set(res.token);
        localStorage.setItem('token', res.token);
        this.loadPermissionsFromApi().subscribe();
      })
    );
  }

  logout(): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).pipe(
      tap(() => {
        this.clearLocalSession();
      }),
      catchError(err => {
        this.clearLocalSession();
        return throwError(() => err);
      })
    );
  }

  clearLocalSession() {
    this.token.set(null);
    this.currentUser.set(null);
    this.permissions.set([]);
    this.permissionsReady.set(false);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('permissions');
  }

  hasRole(allowedRoles: string[]): boolean {
    const user = this.currentUser();
    if (!user) return false;

    if (allowedRoles.includes(user.role)) {
      return true;
    }

    if (allowedRoles.includes('PO Manager') && this.isProcurementUser()) {
      return true;
    }

    return false;
  }

  isProcurementUser(): boolean {
    return isProcurementRole(this.currentUser());
  }

  hasPermission(permissionCode: string): boolean {
    const normalized = permissionCode.trim().toLowerCase();
    return this.permissions().some(permission => permission.toLowerCase() === normalized);
  }

  hasAnyPermission(...permissionCodes: string[]): boolean {
    return permissionCodes.some(code => this.hasPermission(code));
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/profile`);
  }

  updateProfile(payload: { full_name: string; email: string }): Observable<{ message: string; user: UserProfile }> {
    return this.http.put<{ message: string; user: UserProfile }>(`${this.apiUrl}/profile`, payload).pipe(
      tap(res => {
        if (res.user) {
          this.currentUser.set(res.user);
          localStorage.setItem('user', JSON.stringify(res.user));
        }
      })
    );
  }

  changePassword(payload: { oldPassword: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiUrl}/change-password`, payload);
  }
}
