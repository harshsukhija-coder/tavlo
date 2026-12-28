'use client'
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Find, Mark } from './shared'
import { ThemeSwitch } from './shell'

export function Guide({
  sections,
}: {
  sections: { title: string; items: { heading: string; copy: string }[] }[]
}) {
  const [q, search] = useState('')
  const [selected, choose] = useState('All')
  const results = sections
    .filter((s) => selected === 'All' || s.title === selected)
    .map((s) => ({
      ...s,
      items: s.items.filter((a) =>
        (s.title + ' ' + a.heading + ' ' + a.copy).toLowerCase().includes(q.trim().toLowerCase()),
      ),
    }))
    .filter((s) => s.items.length)
  return (
    <main className="diner-v pulse-guide">
      <header className="bill-line">
        <Mark />
        <ThemeSwitch />
      </header>
      <h1>Action guide</h1>
      <Find q={q} set={search} placeholder="Search actions, permissions and settings" />
      <div className="food-filters">
        {['All', ...sections.map((s) => s.title)].map((title) => (
          <button
            key={title}
            className={selected === title ? 'chosen' : ''}
            onClick={() => choose(title)}
            aria-pressed={selected === title}
          >
            {title}
          </button>
        ))}
      </div>
      {!results.length && <p>Try another topic or select All.</p>}
      {results.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.items.map((a) => (
            <details key={a.heading}>
              <summary className="bill-line">
                {a.heading}
                <ChevronDown size={18} />
              </summary>
              <p>{a.copy}</p>
            </details>
          ))}
        </section>
      ))}
    </main>
  )
}
