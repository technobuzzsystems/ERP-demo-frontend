import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';

export interface AdminNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  link_type: string | null;
  link_id: number | null;
  is_read: boolean;
  created_at: string;
}

export interface AdminNotificationResponse {
  notifications: AdminNotification[];
  total: number;
  unreadCount: number;
}

@Injectable({ providedIn: 'root' })
export class AdminNotificationService {
  private readonly api = inject(ApiService);

  readonly notifications = signal<AdminNotification[]>([]);
  readonly unreadCount = signal(0);
  readonly loading = signal(false);

  load(): void {
    this.loading.set(true);
    this.api.get<AdminNotificationResponse>('admin-notifications?limit=50').subscribe({
      next: (res) => {
        this.notifications.set(res.notifications);
        this.unreadCount.set(res.unreadCount);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load admin notifications', err);
        this.loading.set(false);
      },
    });
  }

  markAsRead(id: number): void {
    const current = this.notifications().find(n => n.id === id);
    if (!current || current.is_read) return;

    // Optimistic update
    this.notifications.update(list => list.map(n => n.id === id ? { ...n, is_read: true } : n));
    this.unreadCount.update(c => Math.max(0, c - 1));

    this.api.put(`admin-notifications/${id}/read`, {}).subscribe({
      error: () => this.load(), // rollback on error
    });
  }

  markAllAsRead(): void {
    if (this.unreadCount() === 0) return;

    // Optimistic update
    this.notifications.update(list => list.map(n => ({ ...n, is_read: true })));
    this.unreadCount.set(0);

    this.api.put('admin-notifications/mark-all-read', {}).subscribe({
      error: () => this.load(), // rollback on error
    });
  }
}
