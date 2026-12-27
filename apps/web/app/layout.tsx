import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/sora/index.css'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/fraunces/index.css'
import '@fontsource-variable/fraunces/wght-italic.css'
import './site.css'
import './workspace.css'
import './dining.css'
import type { Metadata } from 'next'
export const metadata: Metadata = {
  title: 'Tavlo · Restaurant OS',
  description: 'Manage orders, tables, kitchen and restaurant operations with Tavlo.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.classList.toggle('pearl',localStorage.getItem('tavlo-appearance')==='pearl')}catch{}",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
