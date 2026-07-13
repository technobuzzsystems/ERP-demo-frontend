import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen flex items-center justify-center bg-zinc-950 text-slate-100 font-sans relative overflow-hidden">
      <!-- Background Decorative Blobs -->
      <div class="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-emerald-600/20 blur-3xl"></div>
      <div class="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl"></div>

      <!-- Login Glass Box -->
      <div class="w-full max-w-md p-8 rounded-3xl glass-panel shadow-2xl relative z-10 mx-4 border border-white/10 bg-slate-900/60 backdrop-blur-xl">
        
        <!-- Logo -->
        <div class="flex flex-col items-center mb-8">
          <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-bold text-2xl shadow-xl shadow-emerald-500/10 mb-4">
            HL
          </div>
          <h1 class="text-2xl font-bold tracking-wide bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">HINDUSTAN LASER</h1>
          <p class="text-[10px] tracking-widest text-slate-400 uppercase mt-1">Enterprise Factory ERP</p>
        </div>

        <h2 class="text-xl font-semibold text-center mb-6">Portal Sign In</h2>

        <!-- Login Form -->
        <form (ngSubmit)="onSubmit()" class="space-y-5">
          <div>
            <label class="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">Username</label>
            <input type="text" 
                   [(ngModel)]="username" 
                   name="username" 
                   required
                   class="w-full px-4 py-3.5 rounded-xl bg-zinc-900/80 border border-white/10 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all duration-200 text-sm placeholder-slate-600"
                   placeholder="Enter username">
          </div>

          <div>
            <div class="flex justify-between items-center mb-1.5">
              <label class="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Password</label>
              <button type="button" (click)="forgotPassword()" class="text-xs font-semibold text-emerald-400 hover:text-emerald-300">Forgot Password?</button>
            </div>
            <input type="password" 
                   [(ngModel)]="password" 
                   name="password" 
                   required
                   class="w-full px-4 py-3.5 rounded-xl bg-zinc-900/80 border border-white/10 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all duration-200 text-sm placeholder-slate-600"
                   placeholder="Enter password">
          </div>

          <!-- Quick access defaults -->
          <div class="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 text-xs text-emerald-400/80 flex items-start gap-2">
            <span class="text-base">💡</span>
            <div>
              <p class="font-semibold text-emerald-400">Demo Account</p>
              <p>Username: <code class="bg-emerald-500/10 px-1 rounded text-white">admin</code> | Password: <code class="bg-emerald-500/10 px-1 rounded text-white">admin123</code></p>
            </div>
          </div>

          <button type="submit" 
                  [disabled]="loading()"
                  class="w-full py-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm tracking-wider shadow-lg shadow-emerald-950/20 active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2">
            <span *ngIf="loading()" class="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
            <span>Sign In</span>
          </button>
        </form>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  username = '';
  password = '';
  loading = signal<boolean>(false);

  onSubmit() {
    if (!this.username || !this.password) {
      this.notification.error('Please enter both username and password');
      return;
    }

    this.loading.set(true);
    this.auth.login({ username: this.username, password: this.password }).subscribe({
      next: () => {
        this.loading.set(false);
        this.notification.success('Logged in successfully!');
        const destination = this.auth.hasRole(['PO Manager']) ? '/purchase-orders' : '/dashboard';
        this.router.navigate([destination]);
      },
      error: err => {
        this.loading.set(false);
        this.notification.error(err.error?.error || 'Invalid credentials');
      }
    });
  }

  forgotPassword() {
    if (!this.username) {
      this.notification.error('Please enter your username/email first.');
      return;
    }
    // In a real implementation, we'd open a modal or navigate to a forgot-password page
    // For now, simulating the API call since the backend expects 'email'
    this.notification.success('Simulated: Password reset link sent to registered email.');
  }
}
