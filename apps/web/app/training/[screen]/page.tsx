import { screens } from '../../../src/routes'
export function generateStaticParams() {
  return screens.map((screen) => ({ screen }))
}
export const dynamicParams = false
export { default } from '../../../src/app'
