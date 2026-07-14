import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';

import { RolePermissionService } from '../../services/role-permission.service';
import { PermissionModuleGroup } from '../../models/role-permission.interface';
import { Permission } from '../../../permissions/models/permission.interface';
import { NotificationService } from '../../../../core/services/notification.service';
import { AuthService } from '../../../../core/services/auth.service';
import { BreadcrumbComponent } from '../../../../shared/components/breadcrumb/breadcrumb.component';
import { PageBackNavComponent } from '../../../../shared/components/page-back-nav/page-back-nav.component';

@Component({
  selector: 'app-role-permissions',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatProgressSpinnerModule,
    BreadcrumbComponent,
    PageBackNavComponent,
  ],
  templateUrl: './role-permissions.component.html',
  styleUrl: './role-permissions.component.scss',
})
export class RolePermissionsComponent implements OnInit {
  private readonly rolePermissionService = inject(RolePermissionService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly roleId = signal<number | null>(null);
  readonly roleName = signal('');
  readonly roleCode = signal('');
  readonly moduleGroups = signal<PermissionModuleGroup[]>([]);
  readonly allPermissionIds = signal<number[]>([]);
  readonly selectedIds = signal<Set<number>>(new Set());
  readonly savedIds = signal<Set<number>>(new Set());
  readonly expandedModules = signal<Set<string>>(new Set());

  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly totalCount = computed(() => this.allPermissionIds().length);
  readonly isAllSelected = computed(() => {
    const total = this.totalCount();
    return total > 0 && this.selectedCount() === total;
  });

  readonly breadcrumbs = [
    { label: 'Dashboard', link: '/dashboard' },
    { label: 'Role Management', link: '/roles' },
    { label: 'Manage Permissions' },
  ];

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) {
      this.notification.error('Invalid role ID');
      this.router.navigate(['/roles']);
      return;
    }

    this.roleId.set(id);
    this.loadData(id);
  }

  hasUnsavedChanges(): boolean {
    return !this.areSetsEqual(this.selectedIds(), this.savedIds());
  }

  isSelected(permissionId: number): boolean {
    return this.selectedIds().has(permissionId);
  }

  isModuleExpanded(module: string): boolean {
    return this.expandedModules().has(module);
  }

  isModuleFullySelected(group: PermissionModuleGroup): boolean {
    return group.permissions.every(permission => this.selectedIds().has(permission.id));
  }

  isModulePartiallySelected(group: PermissionModuleGroup): boolean {
    const selectedInModule = group.permissions.filter(permission => this.selectedIds().has(permission.id)).length;
    return selectedInModule > 0 && selectedInModule < group.permissions.length;
  }

  toggleModuleExpanded(module: string): void {
    const next = new Set(this.expandedModules());
    if (next.has(module)) {
      next.delete(module);
    } else {
      next.add(module);
    }
    this.expandedModules.set(next);
  }

  togglePermission(permissionId: number, checked: boolean): void {
    const next = new Set(this.selectedIds());
    if (checked) {
      next.add(permissionId);
    } else {
      next.delete(permissionId);
    }
    this.selectedIds.set(next);
  }

  toggleModule(group: PermissionModuleGroup, checked: boolean): void {
    const next = new Set(this.selectedIds());
    for (const permission of group.permissions) {
      if (checked) {
        next.add(permission.id);
      } else {
        next.delete(permission.id);
      }
    }
    this.selectedIds.set(next);
  }

  selectAll(): void {
    this.selectedIds.set(new Set(this.allPermissionIds()));
  }

  clearAll(): void {
    this.selectedIds.set(new Set());
  }

  resetChanges(): void {
    this.selectedIds.set(new Set(this.savedIds()));
    this.notification.info('Permission selection reset to last saved state');
  }

  saveChanges(): void {
    const roleId = this.roleId();
    if (!roleId) return;

    this.saving.set(true);

    this.rolePermissionService
      .replaceRolePermissions(roleId, {
        permission_ids: [...this.selectedIds()],
      })
      .subscribe({
        next: (response) => {
          const saved = new Set(response.permission_ids);
          this.savedIds.set(saved);
          this.selectedIds.set(new Set(saved));
          this.saving.set(false);
          this.notification.success('Role permissions saved successfully');
          this.refreshCurrentUserPermissionsIfNeeded(roleId);
        },
        error: (err) => {
          this.saving.set(false);
          this.notification.error(
            this.rolePermissionService.extractErrorMessage(err, 'Failed to save role permissions')
          );
        },
      });
  }

  onCancel(): void {
    if (this.hasUnsavedChanges()) {
      const confirmed = window.confirm('You have unsaved permission changes. Leave this page without saving?');
      if (!confirmed) return;
    }
    this.router.navigate(['/roles/view', this.roleId()]);
  }

  trackPermissionCode(_index: number, permission: Permission): string {
    return permission.permission_code;
  }

  private loadData(roleId: number): void {
    forkJoin({
      grouped: this.rolePermissionService.getAllPermissionsGrouped('Active'),
      assigned: this.rolePermissionService.getRolePermissions(roleId),
    }).subscribe({
      next: ({ grouped, assigned }) => {
        const groups = Object.entries(grouped.groupedByModule)
          .map(([module, permissions]) => ({ module, permissions }))
          .sort((a, b) => a.module.localeCompare(b.module));

        const allIds = groups.flatMap(group => group.permissions.map(permission => permission.id));

        this.roleName.set(assigned.role_name);
        this.roleCode.set(assigned.role_code);
        this.moduleGroups.set(groups);
        this.allPermissionIds.set(allIds);
        this.expandedModules.set(new Set(groups.map(group => group.module)));

        const saved = new Set(assigned.permission_ids);
        this.savedIds.set(saved);
        this.selectedIds.set(new Set(saved));
        this.loading.set(false);
      },
      error: (err) => {
        this.notification.error(
          this.rolePermissionService.extractErrorMessage(err, 'Failed to load role permissions')
        );
        this.router.navigate(['/roles']);
      },
    });
  }

  private areSetsEqual(a: Set<number>, b: Set<number>): boolean {
    if (a.size !== b.size) return false;
    for (const value of a) {
      if (!b.has(value)) return false;
    }
    return true;
  }

  private refreshCurrentUserPermissionsIfNeeded(roleId: number): void {
    const currentUser = this.auth.currentUser();
    if (currentUser?.role_id === roleId) {
      this.auth.loadPermissionsFromApi().subscribe();
    }
  }
}
