import { CanDeactivateFn } from '@angular/router';
import { RolePermissionsComponent } from '../../features/roles/pages/role-permissions/role-permissions.component';

export const rolePermissionsUnsavedGuard: CanDeactivateFn<RolePermissionsComponent> = (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }

  return window.confirm('You have unsaved permission changes. Leave this page without saving?');
};
