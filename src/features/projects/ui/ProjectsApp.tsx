import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { isStandalone } from '../../../pwa/standalone'
import { ExportView } from './ExportView'
import { ImportView, type SyntheticDossier } from './ImportView'
import { MapView } from './MapView'
import { Overview } from './Overview'
import { Banner, RowLink } from './parts'
import { ProjectView } from './ProjectView'
import { ReadingView } from './ReadingView'
import { TaskView } from './TaskView'
import { NewProjectView } from './NewProjectView'
import { RestoreView } from './RestoreView'
import { operationalTarget } from './restoreTarget'
import { ReviewView } from './ReviewView'
import { useProjects } from './useProjects'
import { WriteProvider } from './write'
import { SprintLectura } from './sprint/Lectura'
import { PlatinoFondo, PlatinoScreen, platinoClass } from './visual/Platino'

/**
 * P4a · PROYECTOS on its test page (proyectos.html), outside the app's
 * navigation until P4c. Screens by URL hash, so the back gesture and reloads
 * keep the place:
 *
 *   #/                 PROYECTOS
 *   #/proyecto/<id>    PROYECTO
 *   #/tarea/<id>       TAREA
 *   #/mapa/<id>        MAPA DEL PROYECTO (P90-1, solo lectura)
 *   #/ficha/<id>       FICHA DE LECTURA de una tarea (P90-1, solo lectura)
 *   #/sprint  #/sprint/1…5   DISEÑO DEL SPRINT DE 90 DÍAS (P90-1B, solo lectura: «Por definir»)
 *   #/importar  #/exportar  #/prueba-iphone
 *   #/semana           REVISIÓN SEMANAL (P4b)
 *   #/nuevo-proyecto   NUEVO PROYECTO (P4b)
 *   #/recuperar        RECUPERAR desde una copia, sobre PROYECTOS (P2-R1.4)
 *   #/recuperar-prueba RECUPERAR en el almacén de prueba separado: solo en la página de prueba
 */

type Route =
  | { kind: 'inicio' }
  | { kind: 'proyecto'; id: string }
  | { kind: 'tarea'; id: string }
  | { kind: 'mapa'; id: string }
  | { kind: 'ficha'; id: string }
  | { kind: 'sprint'; n: number }
  | { kind: 'importar' }
  | { kind: 'exportar' }
  | { kind: 'prueba' }
  | { kind: 'semana' }
  | { kind: 'nuevo-proyecto' }
  | { kind: 'recuperar' }
  | { kind: 'recuperar-prueba' }

export function parseRoute(hash: string): Route {
  const [, a, b] = hash.replace(/^#/, '').split('/')
  if (a === 'proyecto' && b) return { kind: 'proyecto', id: decodeURIComponent(b) }
  if (a === 'tarea' && b) return { kind: 'tarea', id: decodeURIComponent(b) }
  if (a === 'mapa' && b) return { kind: 'mapa', id: decodeURIComponent(b) }
  if (a === 'ficha' && b) return { kind: 'ficha', id: decodeURIComponent(b) }
  // P90-1B · The 90-day sprint: #/sprint (entry) and #/sprint/1…5 (its scenes).
  if (a === 'sprint') return { kind: 'sprint', n: Math.max(0, Math.min(5, Number.parseInt(b ?? '0', 10) || 0)) }
  if (a === 'importar') return { kind: 'importar' }
  if (a === 'exportar') return { kind: 'exportar' }
  if (a === 'prueba-iphone') return { kind: 'prueba' }
  if (a === 'semana') return { kind: 'semana' }
  if (a === 'nuevo-proyecto') return { kind: 'nuevo-proyecto' }
  if (a === 'recuperar') return { kind: 'recuperar' }
  if (a === 'recuperar-prueba') return { kind: 'recuperar-prueba' }
  return { kind: 'inicio' }
}

/**
 * P90-1B · Where each map was left, in this visit only (memory, nothing stored): coming back to a map from
 * one of its reading cards finds it at the same height, with the same areas open. Every other screen still
 * starts at the top, as before.
 */
const mapScroll = new Map<string, number>()

function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash))
  useEffect(() => {
    const on = (e: HashChangeEvent) => {
      const before = parseRoute(new URL(e.oldURL).hash)
      if (before.kind === 'mapa') mapScroll.set(before.id, window.scrollY)
      setRoute(parseRoute(window.location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

/** Once the map is drawn again, back to where it was left. */
function useMapReturn(route: Route) {
  useLayoutEffect(() => {
    if (route.kind !== 'mapa') return
    const y = mapScroll.get(route.id)
    if (y) window.scrollTo({ top: y })
  }, [route])
}

function ModePill({ writable, reason }: { writable: boolean; reason?: string }) {
  return (
    <span
      data-testid="mode"
      data-mode={writable ? 'escritura' : 'solo-lectura'}
      title={reason}
      className={`pl-mono inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-0.5 text-[14px] leading-[1.2] ${writable ? 'bg-[var(--line)] text-ink-3' : 'bg-[color-mix(in_srgb,var(--color-aurora)_14%,transparent)] text-[#b5531a]'}`}
    >
      <span className={`size-1.5 rounded-full ${writable ? 'bg-[#1f9d6a]' : 'bg-[var(--color-aurora)]'}`} />
      {writable ? 'Escritura protegida' : 'Solo lectura'}
    </span>
  )
}

/**
 * `embedded` (P4c): inside ELYUM as a section. No page background (the app's
 * atmosphere is behind), no «prueba» label or build stamp, room for the
 * bottom navigation. Same screens, same store.
 */
/**
 * P2-R1.4 · What only the test page has (`ui/testKit.tsx`, passed by `ui/main.tsx`). ELYUM passes
 * nothing, so its build does not include any of it.
 */
export interface TestKit {
  label: string
  synthetic: readonly SyntheticDossier[]
  route(kind: 'prueba' | 'recuperar-prueba'): ReactNode
  menu: ReactNode
}

export function ProjectsApp({ embedded = false, test }: { embedded?: boolean; test?: TestKit }) {
  const p = useProjects()
  const route = useRoute()
  useMapReturn(route)
  const s = p.state
  // P2-R1.4 · One destination for Recuperar: the same storage and locks as this PROYECTOS. Refreshes it when done.
  const reload = p.reload
  const restoreTarget = useMemo(
    () => operationalTarget({ where: typeof window !== 'undefined' && isStandalone(window) ? 'en esta app instalada' : 'en este navegador', onRefresh: () => void reload() }),
    [reload],
  )

  let body
  if (!s) body = <p className="py-20 text-center text-[14px] text-ink-3">Abriendo PROYECTOS…</p>
  // Test page only: without the kit (ELYUM) these routes fall through to PROYECTOS.
  else if (route.kind === 'prueba' && test) body = test.route('prueba')
  else if (route.kind === 'exportar') body = <ExportView embedded={embedded} />
  // Before the «unreadable» check: Recuperar explains itself why it does not write over unreadable data (D4).
  else if (route.kind === 'recuperar') body = <RestoreView target={restoreTarget} />
  // The separate test store and its tools: test page only, never inside ELYUM.
  else if (route.kind === 'recuperar-prueba' && test && !embedded) body = test.route('recuperar-prueba')
  else if (s.status !== 'listo')
    body = (
      <div className="flex flex-col gap-3 pt-6">
        <Banner tone="error">
          Los datos guardados de PROYECTOS no se pueden leer ({s.reason}). No se han tocado ni se sobrescribirán. Expórtalos tal cual para conservarlos.
        </Banner>
        <a href="#/exportar" className="text-[15px] text-electric">
          Ir a Exportar
        </a>
      </div>
    )
  else if (route.kind === 'importar') body = <ImportView p={p} {...(test && !embedded ? { synthetic: test.synthetic } : {})} />
  else if (route.kind === 'proyecto') body = <ProjectView data={s.data} projectId={route.id} />
  else if (route.kind === 'tarea') body = <TaskView data={s.data} taskId={route.id} />
  else if (route.kind === 'mapa') body = <MapView data={s.data} projectId={route.id} />
  else if (route.kind === 'ficha') body = <ReadingView data={s.data} taskId={route.id} />
  else if (route.kind === 'sprint') body = <SprintLectura n={route.n} cycle={s.data.cycle} />
  else if (route.kind === 'semana') body = <ReviewView data={s.data} />
  else if (route.kind === 'nuevo-proyecto') body = <NewProjectView data={s.data} />
  else
    body = (
      <>
        <Overview data={s.data} embedded={embedded} />
        <div className="mt-8 surface-quiet overflow-hidden rounded-[20px]">
          <RowLink href="#/semana" testId="go-review">
            <p className="text-[17px] font-medium text-ink">Revisión semanal</p>
            <p className="text-[15px] leading-[1.4] text-ink-3">Capacidad, compromisos, encargos y aprobaciones</p>
          </RowLink>
          <RowLink href="#/nuevo-proyecto" testId="go-new-project">
            <p className="text-[17px] font-medium text-ink">Nuevo proyecto</p>
            <p className="text-[15px] leading-[1.4] text-ink-3">Nombre y objetivo, sin dossier</p>
          </RowLink>
          <RowLink href="#/importar" testId="go-import">
            <p className="text-[17px] font-medium text-ink">Importar un dossier</p>
            <p className="text-[15px] leading-[1.4] text-ink-3">Con vista previa; nada se guarda sin confirmar</p>
          </RowLink>
          <RowLink href="#/exportar" testId="go-export">
            <p className="text-[17px] font-medium text-ink">Exportar una copia</p>
            <p className="text-[15px] leading-[1.4] text-ink-3">Generarla y verificarla</p>
          </RowLink>
          <RowLink href="#/recuperar" testId="go-restore">
            <p className="text-[17px] font-medium text-ink">Recuperar desde una copia</p>
            <p className="text-[15px] leading-[1.4] text-ink-3">Con vista previa; nada se escribe sin confirmar y lo de antes queda guardado</p>
          </RowLink>
          {/* Test tools: on the test page only (its kit), never in ELYUM's menu or build. */}
          {test && !embedded && test.menu}
        </div>
      </>
    )

  const inner = (
    <>
      <div className="flex items-center justify-between gap-3 pt-1 pb-1">
        <span className="text-[14px] text-ink-3 uppercase">{embedded || !test ? 'Proyectos' : test.label}</span>
        {s?.status === 'listo' && <ModePill writable={s.writable} reason={s.readOnlyReason} />}
      </div>
      {s?.status === 'listo' && !s.writable && route.kind !== 'prueba' && (
        <div className="mt-2">
          <Banner tone="warn">Solo lectura en este navegador: {s.readOnlyReason ?? 'no ofrece Web Locks'}. Puedes consultar y exportar; no se guarda nada.</Banner>
        </div>
      )}
      {s?.status === 'listo' && s.pendingRecovery && route.kind !== 'recuperar' && route.kind !== 'recuperar-prueba' && (
        <div className="mt-2" data-testid="pending-recovery">
          <Banner tone="warn">
            {s.pendingRecovery} Mientras tanto PROYECTOS no guarda cambios: puedes consultar y exportar.{' '}
            <a href="#/recuperar" className="text-electric underline" data-testid="pending-recovery-go">
              Resolverla en Recuperar
            </a>
          </Banner>
        </div>
      )}
      {p.notice && (
        <div className="mt-2" onClick={p.clearNotice}>
          <Banner tone="info">{p.notice}</Banner>
        </div>
      )}
      <PlatinoScreen screen={window.location.hash || '#/'}>{body}</PlatinoScreen>
    </>
  )

  if (embedded)
    return (
      <WriteProvider p={p}>
        <main className={`${platinoClass} relative z-10 mx-auto w-full max-w-[560px] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(7rem+env(safe-area-inset-bottom))] lg:pt-12`} data-testid="projects-section">
          {inner}
        </main>
      </WriteProvider>
    )

  return (
    <WriteProvider p={p}>
    <div className={`${platinoClass} relative min-h-dvh`}>
      <PlatinoFondo />
      <div className="mx-auto w-full max-w-[560px] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {inner}
        <p className="mt-12 text-center font-mono text-[10.5px] text-ink-4" data-testid="build">
          P4a · {new URL(import.meta.url).pathname.split('/').pop()}
        </p>
      </div>
    </div>
    </WriteProvider>
  )
}
