import { Injectable, signal, effect } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  darkMode = signal<boolean>(false);

  constructor() {
    // Load setting
    const saved = localStorage.getItem('dark-mode');
    if (saved) {
      this.darkMode.set(saved === 'true');
    } else {
      // Default to dark mode for premium look
      this.darkMode.set(true);
    }

    // Effect to apply theme class
    effect(() => {
      const isDark = this.darkMode();
      localStorage.setItem('dark-mode', String(isDark));
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    });
  }

  toggleTheme() {
    this.darkMode.update(val => !val);
  }
}
