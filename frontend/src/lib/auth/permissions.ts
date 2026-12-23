import type { UserRole } from '@/types/database';

export type PermissionAction =
  | 'view_financial_reports'
  | 'manage_employees'
  | 'configure_pricing'
  | 'permanent_delete'
  | 'export_backup'
  | 'manage_stock'
  | 'issue_rental'
  | 'process_return'
  | 'collect_payment'
  | 'add_customer'
  | 'add_machine'
  | 'use_ai';

const OWNER_ONLY_PERMISSIONS = new Set<PermissionAction>([
  'view_financial_reports',
  'manage_employees',
  'configure_pricing',
  'permanent_delete',
  'export_backup',
]);

export function hasPermission(role: UserRole, action: PermissionAction): boolean {
  if (role === 'owner') return true;
  return !OWNER_ONLY_PERMISSIONS.has(action);
}
