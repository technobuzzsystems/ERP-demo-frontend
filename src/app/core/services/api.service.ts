import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly baseUrl = environment.apiBaseUrl;

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders();
    const token = this.auth.token();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  }

  // Generic Request Handlers
  get<T>(path: string, params?: any): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${path}`, {
      headers: this.getHeaders(),
      params
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  post<T>(path: string, body: any): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${path}`, body, {
      headers: this.getHeaders()
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  put<T>(path: string, body: any): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}/${path}`, body, {
      headers: this.getHeaders()
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  patch<T>(path: string, body: any = {}): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}/${path}`, body, {
      headers: this.getHeaders()
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  delete<T>(path: string): Observable<T> {
    return this.http.delete<T>(`${this.baseUrl}/${path}`, {
      headers: this.getHeaders()
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  // File Upload Helper
  uploadFile<T>(path: string, formData: FormData): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${path}`, formData, {
      headers: this.getHeaders() // Multer sets its own boundary headers, do not manually force Content-Type
    }).pipe(catchError(error => this.handleAuthError<T>(error)));
  }

  private handleAuthError<T>(error: HttpErrorResponse): Observable<T> {
    if (this.isSessionExpiredError(error)) {
      this.auth.logout();
      this.router.navigate(['/login']);
    }

    return throwError(() => error);
  }

  private isSessionExpiredError(error: HttpErrorResponse): boolean {
    if (error.status === 401) {
      return true;
    }

    const message = String(error.error?.error || error.message || '').toLowerCase();
    return error.status === 403 && (message.includes('expired token') || message.includes('invalid token'));
  }
}
