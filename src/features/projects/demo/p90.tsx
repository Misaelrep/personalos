import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../../../styles/index.css'
import { validateProjectsData } from '../domain/schema'
import type { ProjectsData } from '../domain/types'
import { MapView } from '../ui/MapView'
import { Banner } from '../ui/parts'
import { Overview } from '../ui/Overview'
import { ProjectView } from '../ui/ProjectView'
import { parseRoute } from '../ui/ProjectsApp'
import { ReadingView } from '../ui/ReadingView'
import { TaskView } from '../ui/TaskView'
import { demoP90 } from './p90-data'
import { Notice, Scene, SprintHome } from './sprint/Escenas'
import { DemoProvider, useDemo } from './sprint/estado'
import { PlatinoFondo, PlatinoScreen, platinoClass } from '../ui/visual/Platino'

/**
 * P90-1 · Demonstration page (demo-p90.html), built for Vercel previews only (vite.config.ts), never for
 * production. The six INVENTED projects of the E1 demonstration, with invented areas, results and
 * deliverables on three of them so the map has something to show, held in memory. This page reads and
 * writes no storage at all, so it cannot see or change anyone's PROYECTOS. With no WriteProvider, every
 * screen is read-only (useWrite() → writable: false). The date is the device's real date.
 *
 * P90-1B adds the interactive design of the 90-day sprint (#/sprint, #/sprint/1…5, demo/sprint): simulated
 * proposals and a simulated approval, in this page's memory. A state the person clarifies inside the sprint
 * scenes changes only this memory copy, so the other screens of the demonstration read the same data.
 */

// Without the app's manifest, iOS never adds THIS page as ELYUM.
document.querySelectorAll('link[rel="manifest"]').forEach((l) => l.remove())

const data: ProjectsData = demoP90()
const valid = validateProjectsData(data)

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    // Going back (browser or gesture) returns to where the screen was left; any other change starts at the top.
    const saved = new Map<string, number>()
    let current = window.location.hash
    let back = false
    const pop = () => (back = true)
    const on = () => {
      saved.set(current, window.scrollY)
      current = window.location.hash
      setHash(current)
      const y = back ? (saved.get(current) ?? 0) : 0
      back = false
      requestAnimationFrame(() => window.scrollTo(0, y))
    }
    window.addEventListener('popstate', pop)
    window.addEventListener('hashchange', on)
    return () => {
      window.removeEventListener('popstate', pop)
      window.removeEventListener('hashchange', on)
    }
  }, [])
  return hash
}

function Demo() {
  const route = parseRoute(useHash())
  const { data } = useDemo().s
  const body = !valid.ok ? (
    <Banner tone="error">Los datos de demostración no son válidos.</Banner>
  ) : route.kind === 'proyecto' ? (
    <ProjectView data={data} projectId={route.id} />
  ) : route.kind === 'tarea' ? (
    <TaskView data={data} taskId={route.id} />
  ) : route.kind === 'mapa' ? (
    <MapView data={data} projectId={route.id} />
  ) : route.kind === 'ficha' ? (
    <ReadingView data={data} taskId={route.id} />
  ) : route.kind === 'sprint' ? (
    route.n ? <Scene n={route.n} /> : <SprintHome />
  ) : (
    <Overview data={data} embedded />
  )
  return (
    <div className={`${platinoClass} relative min-h-dvh`}>
      <PlatinoFondo />
      <div className="mx-auto w-full max-w-[560px] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <div className="pt-1 pb-2" data-testid="demo-banner">
          <span className="text-[11px] tracking-[0.08em] text-ink-4 uppercase">Demostración P90-1B · proyectos inventados · no se guarda nada</span>
        </div>
        <PlatinoScreen screen={window.location.hash || '#/'}>
          <Notice />
          {body}
        </PlatinoScreen>
        <p className="mt-12 text-center font-mono text-[10.5px] text-ink-4" data-testid="build">
          Demostración P90-1 · datos sintéticos en memoria
        </p>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DemoProvider data={data}>
      <Demo />
    </DemoProvider>
  </StrictMode>,
)
