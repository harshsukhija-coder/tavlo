// Role groups shared by Hono, navigation and the owner's comparison.
export const owners = ['owner']
export const manage = [...owners, 'manager']
export const purchase = [...manage, 'buyer']
export const billing = [...manage, 'cashier']
export const prepare = [...billing, 'kitchen']
export const platformOnly: string[] = []

export const descriptions = {
  owner: 'All restaurants in the organization, including staff, loyalty and reporting.',
  manager: 'Service, menus, customers, purchases, reports and restaurant details.',
  cashier: 'Orders, table QR codes, serving, visits, history codes and payments.',
  kitchen: 'Active kitchen tickets and preparation through Ready. Prices and guest contacts are hidden.',
  buyer: 'Purchase orders, suppliers, ingredients and stock.',
}
export type Role = keyof typeof descriptions
export const privileges: [string, string[]][] = [
  ['View active kitchen tickets and advance preparation', prepare],
  ['Take orders and manage table QR codes', billing],
  ['See order totals, cancel orders and record payments', billing],
  ['View sales reports and export sales', manage],
  ['View customer contact details and visits', billing],
  ['Issue one-time order history codes', billing],
  ['Append items and mark orders served', billing],
  ['View birthdays and edit recipes or offers', manage],
  ['Browse global products and edit restaurant menus', manage],
  ['Create, edit and delete combos', manage],
  ['Handle suppliers, purchases, deliveries and returns', purchase],
  ['View and adjust inventory', purchase],
  ['Update restaurant details and ordering status', manage],
  ['Configure the surprise box', owners],
  ['Add staff, change roles or disable accounts', owners],
  ['Add restaurants to the organization', owners],
  ['Manage organizations and edit shared products', platformOnly],
]
