import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { Router } from '@angular/router';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<any>(null);

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  
  const token = authService.token();
  
  if (token) {
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      },
      withCredentials: true
    });
  } else {
    req = req.clone({
      withCredentials: true
    });
  }

  const isAuthRoute = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
  
  if (token && !isAuthRoute && authService.isTokenExpired(token)) {
    if (!isRefreshing) {
      isRefreshing = true;
      refreshTokenSubject.next(null);

      return authService.refreshToken().pipe(
        switchMap((res: any) => {
          isRefreshing = false;
          refreshTokenSubject.next(res.token);
          req = req.clone({
            setHeaders: {
              Authorization: `Bearer ${res.token}`
            }
          });
          return next(req);
        }),
        catchError((refreshError) => {
          isRefreshing = false;
          authService.clearLocalSession();
          router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    } else {
      return refreshTokenSubject.pipe(
        filter(t => t != null),
        take(1),
        switchMap(jwt => {
          return next(req.clone({
            setHeaders: {
              Authorization: `Bearer ${jwt}`
            }
          }));
        })
      );
    }
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !isAuthRoute) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshTokenSubject.next(null);

          return authService.refreshToken().pipe(
            switchMap((res: any) => {
              isRefreshing = false;
              refreshTokenSubject.next(res.token);
              req = req.clone({
                setHeaders: {
                  Authorization: `Bearer ${res.token}`
                }
              });
              return next(req);
            }),
            catchError((refreshError) => {
              isRefreshing = false;
              authService.clearLocalSession();
              router.navigate(['/login']);
              return throwError(() => refreshError);
            })
          );
        } else {
          return refreshTokenSubject.pipe(
            filter(t => t != null),
            take(1),
            switchMap(jwt => {
              return next(req.clone({
                setHeaders: {
                  Authorization: `Bearer ${jwt}`
                }
              }));
            })
          );
        }
      }
      return throwError(() => error);
    })
  );
};
