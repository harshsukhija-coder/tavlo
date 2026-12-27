'use client'
import { useState } from 'react'
import { Check, Minus, Users, ShieldCheck, Building2, ArrowRight } from 'lucide-react'
import { useStudio } from './context'
import { Head, Find, Button, Empty } from './shared'
import { Choice } from './choice'
import { descriptions, privileges, type Role } from './access'

const roles = Object.keys(descriptions) as Role[]
const title = (r: Role) => r[0].toUpperCase() + r.slice(1)
function Permission({ allowed }: { allowed: boolean }) {
  return (
    <span
      className={'permission ' + (allowed ? 'can' : '')}
      role="img"
      aria-label={allowed ? 'Allowed' : 'No access'}
    >
      {allowed ? <Check size={17} /> : <Minus size={15} />}
    </span>
  )
}
export function RoleGuide() {
  const { data, go } = useStudio()
  const [role, select] = useState<Role>('manager'),
    [other, compare] = useState<Role>('cashier')
  const [search, set] = useState(''),
    [diff, toggle] = useState(false)
  const rows = privileges.filter(
    ([name, group]) =>
      name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!diff || group.includes(role) !== group.includes(other)),
  )
  const options = (skip: Role) =>
    roles
      .filter((r) => r !== skip)
      .map((r) => (
        <option key={r} value={r}>
          {title(r)}
        </option>
      ))
  return (
    <>
      <Head
        title={
          <>
            Roles &amp; <em>privileges</em>
          </>
        }
        subtitle={'Access at ' + data.restaurant.name}
      >
        <Button onClick={() => go('staff')}>
          <Users />
          Manage team
          <ArrowRight />
        </Button>
      </Head>
      <div className="role-guide vstack">
        <section className="surface-v role-overview">
          <h2 className="title-icon">
            <ShieldCheck />
            Who can do what?
          </h2>
          <p>
            Owners can work across their organization. Each staff account is assigned to one restaurant.
            Choose two roles to compare their access.
          </p>
          <div className="role-pair">
            {([role, other] as const).map((r, i) => (
              <div key={i}>
                <Choice
                  aria-label={i ? 'Compare with' : 'First role'}
                  value={r}
                  onValueChange={(v) => {
                    if (i) compare(v as Role)
                    else select(v as Role)
                  }}
                >
                  {options(i ? role : other)}
                </Choice>
                <p>{descriptions[r]}</p>
                <small>
                  {data.staff.filter((s) => s.active && s.role === r).length} active at this restaurant
                </small>
              </div>
            ))}
          </div>
        </section>
        <section className="surface-v permission-panel">
          <div className="permission-tools">
            <Find q={search} set={set} placeholder="Find a privilege" />
            <button aria-pressed={diff} onClick={() => toggle(!diff)}>
              {diff && <Check size={15} />}Differences only
            </button>
          </div>
          <table>
            <thead>
              <tr>
                <th scope="col">Privilege</th>
                <th scope="col">{title(role)}</th>
                <th scope="col">{title(other)}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([name, group]) => (
                <tr key={name}>
                  <th scope="row">
                    {name}
                    {!group.length && <small>Root admin only</small>}
                  </th>
                  <td>
                    <Permission allowed={group.includes(role)} />
                  </td>
                  <td>
                    <Permission allowed={group.includes(other)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <Empty>
              No matches.{' '}
              <button
                className="text-link"
                onClick={() => {
                  set('')
                  toggle(false)
                }}
              >
                Show all privileges
              </button>
            </Empty>
          )}
        </section>
        <section className="surface-v role-overview">
          <h2 className="title-icon">
            <Building2 />
            Root administrators
          </h2>
          <p>
            The root organization’s owner has access across all organizations and restaurants. Only root
            administrators can manage tenants and change products for the whole platform.
          </p>
        </section>
      </div>
    </>
  )
}
