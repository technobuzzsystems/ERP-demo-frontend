export const PROCUREMENT_ROLE_CODES = ['PO_MANAGER', 'PURCHASE_MANAGER'];

const PROCUREMENT_ROLE_NAMES = new Set(['po manager', 'purchase manager']);

export function normalizeRoleKey(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ');
}

export interface RoleIdentity {
  role?: string | null;
  role_code?: string | null;
}

export function isProcurementRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;

  const roleCode = user.role_code?.trim().toUpperCase();
  if (roleCode && PROCUREMENT_ROLE_CODES.includes(roleCode)) {
    return true;
  }

  return PROCUREMENT_ROLE_NAMES.has(normalizeRoleKey(user.role));
}

export const PROCUREMENT_PERMISSIONS = [
  'units.view',
  'vendors.view',
  'items.view',
  'purchase_orders.view',
  'purchase_orders.create',
  'purchase_orders.edit',
] as const;

/** Job Cards register — Admin and Designer only */
export const JOB_CARD_REGISTER_PERMISSION = 'jobcards.create';

export function canAccessJobCardRegister(auth: { hasPermission: (code: string) => boolean }): boolean {
  return auth.hasPermission(JOB_CARD_REGISTER_PERMISSION);
}

/** Designer role — used for designer-specific dashboard */
export function isDesignerRole(user: RoleIdentity | null | undefined): boolean {
  if (!user) return false;
  if (user.role_code?.trim().toUpperCase() === 'DESIGNER') return true;
  return normalizeRoleKey(user.role) === 'designer';
}
