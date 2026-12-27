export const screens = [
  'dashboard',
  'pos',
  'orders',
  'tables',
  'kitchen',
  'menu',
  'inventory',
  'customers',
  'staff',
  'reports',
  'tenants',
  'settings',
  'day',
  'reservations',
  'purchases',
  'campaigns',
  'integrations',
  'support',
  'tokens',
  'guest',
  'welcome',
  'pricing',
  'signup',
  'login',
  'demo',
] as const
export type Screen = (typeof screens)[number]
export const roles = [
  'Owner',
  'Outlet manager',
  'Cashier',
  'Captain',
  'Kitchen staff',
  'Inventory manager',
  'Accountant',
  'Platform admin',
] as const
export type Role = (typeof roles)[number]
const permissions: Record<Role, readonly Screen[]> = {
  Owner: screens,
  'Platform admin': screens,
  'Outlet manager': [
    'dashboard',
    'pos',
    'orders',
    'tables',
    'kitchen',
    'menu',
    'inventory',
    'customers',
    'staff',
    'reports',
    'settings',
    'day',
    'reservations',
    'purchases',
    'campaigns',
    'integrations',
    'tokens',
  ],
  Cashier: ['pos', 'orders', 'tables', 'day', 'customers'],
  Captain: ['tables', 'pos', 'orders', 'reservations'],
  'Kitchen staff': ['kitchen', 'tokens'],
  'Inventory manager': ['inventory', 'purchases'],
  Accountant: ['reports'],
}
export function allowed(role: Role, screen: Screen) {
  return (
    permissions[role].includes(screen) ||
    ['guest', 'welcome', 'pricing', 'signup', 'login', 'demo', 'support'].includes(screen)
  )
}
export function home(role: Role) {
  return permissions[role][0]
}
