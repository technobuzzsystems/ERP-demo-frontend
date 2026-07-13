import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap, catchError } from 'rxjs/operators';
import { Observable, throwError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  isProcurementRole,
  PROCUREMENT_PERMISSIONS,
} from '../constants/role.constants';

export interface UserProfile {
  id: number;
  user_code: string;
  username: string;
  email: string;
  role: string;
  role_id?: number | null;
  role_code?: string | null;
}

export interface LoginResponse {
  token: string;
  user: UserProfile;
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
        this.permissions.set(JSON.parse(savedPermissions));
      }
    } catch {
      // Drop corrupted session data so the app can still load the login page.
      this.clearLocalSession();
    }
  }

  isLoggedIn(): boolean {
    return !!this.token();
  }

  login(credentials: { username: string; password: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials, { withCredentials: true }).pipe(
      tap(res => {
        this.token.set(res.token);
        this.currentUser.set(res.user);
        localStorage.setItem('token', res.token);
        localStorage.setItem('user', JSON.stringify(res.user));
        this.fetchPermissions(res.user).subscribe();
      })
    );
  }

  private fetchPermissions(user: UserProfile): Observable<string[]> {
    if (user.role === 'Super Admin' || user.role === 'Admin') {
      const allPerms = ['*'];
      this.permissions.set(allPerms);
      localStorage.setItem('permissions', JSON.stringify(allPerms));
      return of(allPerms);
    }

    if (isProcurementRole(user)) {
      const procurementPerms = [...PROCUREMENT_PERMISSIONS];
      this.permissions.set(procurementPerms);
      localStorage.setItem('permissions', JSON.stringify(procurementPerms));
      return of(procurementPerms);
    }

    this.permissions.set([]);
    localStorage.setItem('permissions', JSON.stringify([]));
    return of([]);
  }

  refreshToken(): Observable<any> {
    return this.http.post<{ token: string }>(`${this.apiUrl}/refresh`, {}, { withCredentials: true }).pipe(
      tap(res => {
        this.token.set(res.token);
        localStorage.setItem('token', res.token);
      })
    );
  }

  logout(): Observable<any> {
    return this.http.post(`${this.apiUrl}/logout`, {}, { withCredentials: true }).pipe(
      tap(() => {
        this.clearLocalSession();
      }),
      catchError(err => {
        // Clear session even if backend logout fails
        this.clearLocalSession();
        return throwError(() => err);
      })
    );
  }

  clearLocalSession() {
    this.token.set(null);
    this.currentUser.set(null);
    this.permissions.set([]);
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

  hasPermission(permissionName: string): boolean {
    const perms = this.permissions();
    if (perms.includes('*')) return true;
    return perms.includes(permissionName);
  }
}
