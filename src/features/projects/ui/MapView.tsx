import { Fragment, useLayoutEffect, useRef, useState } from 'react'

import { Inline } from './inline'
import { Label } from '../../../components/ui/Label'
import { displayRef } from '../domain/ids'
import type { ProjectsData, Task } from '../domain/types'
import { Card, Empty, Mono, RowLink, Section, StageChip, Title, TopBar } from './parts'
import { projectMapOf, type MapArea } from './orientacion'
import { Fold, OriginLegend, OriginTag, Said } from './OrientationParts'
import { STAGES, stageOf, type Stage } from './view'
import { GAP, Sequence, useReveal } from './visual/Aparicion'
import { HeroOrb, Pearl, ProjectMark, type RingCounts } from './visual/Orbe'

/**
 * P90-1B · Visual layer from the approved prototype (e8c771b, prototipo/mapa.tsx): the project as a central
 * platinum orb, a line of light down to its areas, each area a pearl with its ring of states. Only what P90-1
 * already shows: the areas of the dossier, the engine's counts, «Por definir» where the data says nothing.
 * Nothing is linked that the data does not link (no simulated results, no blocks deduced from titles).
 *
 * P90-1 · MAPA DEL PROYECTO. Read-only. Only what the dossier gives: the objective, the expected
 * results and the areas, each as written. The data does not say which area or task leads to which
 * result, so they are never linked. Each task opens its reading card.
 */

export const readingHref = (t: Task) => `#/ficha/${encodeURIComponent(t.id)}`
export const mapHref = (projectId: string) => `#/mapa/${encodeURIComponent(projectId)}`

function TaskLine({ t, data }: { t: Task; data: ProjectsData }) {
  // P90-1B · ID and state on one line, the title below at full width: the area's fold sits next to its
  // pearl, so the row is narrower than in P90-1 (320 px).
  return (
    <RowLink href={readingHref(t)} testId="map-task">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Mono>{displayRef(t) ?? 'sin ID'}</Mono>
          <StageChip stage={stageOf(data, t)} />
        </div>
        <p className="mt-1 text-[16px] leading-[1.4] text-ink"><Inline text={t.title} /></p>
      </div>
    </RowLink>
  )
}

/** How many tasks of an area are in each stage, in words that take a number. */
const STAGE_COUNT: Record<Stage, string> = {
  lista: 'se pueden hacer',
  'por-verificar': 'por comprobar',
  bloqueada: 'no pueden avanzar',
  'por-clasificar': 'por aclarar',
  'en-aprobacion': 'esperan visto bueno',
  cerrada: 'cerradas',
}

/** «10 abiertas · 3 por comprobar · 3 no pueden avanzar · 4 por aclarar»: a calculation, in plain words. */
function areaHint(a: MapArea): string {
  const parts = [`${a.open} ${a.open === 1 ? 'abierta' : 'abiertas'}`, a.closed ? `${a.closed} ${a.closed === 1 ? 'cerrada' : 'cerradas'}` : '']
  const stages = STAGES.filter((s) => a.byStage[s]).map((s) => `${a.byStage[s]} ${STAGE_COUNT[s]}`)
  return [...parts, ...stages].filter(Boolean).join(' · ')
}

/** The ring of a pearl: closed tasks, open ones that wait for a decision or check of yours, the rest. A calculation. */
const YOURS: Stage[] = ['por-clasificar', 'por-verificar', 'en-aprobacion']
function ringOf(a: MapArea): RingCounts {
  const tuyas = YOURS.reduce((n, s) => n + (a.byStage[s] ?? 0), 0)
  return { cerradas: a.closed, tuyas, abiertas: Math.max(0, a.open - tuyas) }
}

/** The line of light from the project's orb down to the rail of its areas (drawn once; still with reduced movement). */
const RAIL_X = 23
function Descent({ running }: { running: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const on = () => setW(el.getBoundingClientRect().width)
    on()
    const ro = new ResizeObserver(on)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const d = `M${w / 2},0 C${w / 2},34 ${RAIL_X},26 ${RAIL_X},60`
  return (
    <div ref={box} aria-hidden className="h-[60px] w-full" data-testid="map-descent">
      {w > 0 && (
        <svg className="pointer-events-none block h-[60px] w-full overflow-visible">
          <defs>
            <linearGradient id="pl-light" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#3a82f6" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#c8d8ee" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          <path d={d} fill="none" stroke="white" strokeOpacity={0.85} strokeWidth={6} strokeLinecap="round" />
          <path d={d} pathLength={1} className={running ? 'pl-line-draw' : undefined} fill="none" stroke="url(#pl-light)" strokeWidth={2.2} strokeLinecap="round" />
        </svg>
      )}
    </div>
  )
}

/** The areas on a rail of light: each one a pearl (its ring and open tasks) and its fold with the tasks. */
function AreaRail({ m, data }: { m: NonNullable<ReturnType<typeof projectMapOf>>; data: ProjectsData }) {
  const reveal = useReveal()
  return (
    <div className="relative" data-testid="map-rail">
      <span aria-hidden className="absolute top-0 bottom-8 left-[22px] w-[2px] rounded-full bg-[linear-gradient(180deg,rgba(214,206,240,0.95),rgba(200,216,238,0.95)_50%,rgba(242,218,220,0.8))]" />
      {m.areas.map((a, i) => {
        const r = reveal(0.9 + i * GAP, 'relative flex items-start gap-3')
        return (
          <div key={a.name} className={r.className} style={r.style}>
            <span className="mt-[18px] shrink-0" data-testid="map-pearl">
              <Pearl size={46} counts={ringOf(a)} on={false}>
                <span className="pl-mono text-[14px] font-medium">{a.open}</span>
              </Pearl>
            </span>
            <div className="min-w-0 flex-1">
              <Fold flush memo={`mapa:${m.project.id}:${a.name}`} testId="map-area" title={<span className="flex flex-wrap items-center gap-2"><Inline text={a.name} /><OriginTag origin={a.origin} /></span>} hint={areaHint(a)}>
                {a.tasks.map((t) => (
                  <TaskLine key={t.id} t={t} data={data} />
                ))}
              </Fold>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** The project as its central orb, entering softly; with areas, a line of light runs down to them. */
function MapOrb({ m }: { m: NonNullable<ReturnType<typeof projectMapOf>> }) {
  const reveal = useReveal()
  const orb = reveal(0.34, 'pl-orb-enter')
  const line = reveal(0.72)
  const running = orb.className.includes('pl-in')
  return (
    <div className="mt-2 flex flex-col items-center" data-testid="map-orb-block">
      <div className={orb.className} style={orb.style}>
        <HeroOrb size={104} testId="map-orb">
          <ProjectMark className="size-9" />
        </HeroOrb>
      </div>
      {m.hasAreas && (
        <div className={`w-full ${line.className}`} style={line.style}>
          <Descent running={running} />
        </div>
      )}
    </div>
  )
}

export function MapView({ data, projectId }: { data: ProjectsData; projectId: string }) {
  const m = projectMapOf(data, projectId)
  if (!m) {
    return (
      <>
        <TopBar back="#/" backLabel="Proyectos" />
        <Empty>Este proyecto no existe en los datos guardados.</Empty>
      </>
    )
  }
  const { project } = m
  // Keyed by what it shows. Areas opened in this visit stay open when coming back from a reading card.
  return (
    <Fragment key={projectId}>
    <Sequence id={`mapa:${projectId}`} length={1.6}>
      <TopBar back={`#/proyecto/${encodeURIComponent(project.id)}`} backLabel={project.name} />
      <Title kicker={<Label>Mapa del proyecto</Label>}>
        <Inline text={project.name} />
      </Title>
      <OriginLegend />

      <Section label="Objetivo">
        <Card className="px-4 py-3.5" testId="map-objective">
          {m.objective ? (
            <Said origin={m.objectiveOrigin}><Inline text={m.objective} /></Said>
          ) : (
            <Said origin="por-definir">Objetivo por definir: no consta en tus datos.</Said>
          )}
        </Card>
      </Section>

      <Section label="Resultados esperados" count={m.results.length || undefined}>
        <Card className="px-4 py-3.5" testId="map-results">
          {m.results.length ? (
            <>
              <OriginTag origin={m.resultsOrigin} />
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[17px] leading-[1.45] text-ink">
                {m.results.map((r, i) => (
                  <li key={i} data-testid="map-result"><Inline text={r} /></li>
                ))}
              </ul>
              <p className="mt-3 text-[15px] leading-[1.45] text-ink-3">Los datos no dicen qué áreas o tareas llevan a cada resultado, así que no se enlazan.</p>
            </>
          ) : (
            <Said origin="por-definir">Resultados por definir: no constan en tus datos.</Said>
          )}
        </Card>
      </Section>

      <Section label="Áreas" count={m.areas.length || undefined}>
        {m.hasAreas ? (
          <div data-testid="map-areas">
            <MapOrb m={m} />
            <AreaRail m={m} data={data} />
            <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[15px] leading-[1.45] text-ink-3">
              <span>Cada área lleva su origen. Los recuentos son un</span>
              <OriginTag origin="calculo" />
            </p>
            <p className="mt-1 px-1 text-[15px] leading-[1.45] text-ink-3" data-testid="map-ring-legend">
              En cada perla, el número es de tareas abiertas; el anillo marca en tinta las cerradas y en ámbar las que esperan una decisión o comprobación tuya. La línea solo une el proyecto con sus áreas: no dice a qué resultado aporta cada una.
            </p>
          </div>
        ) : (
          <>
            <MapOrb m={m} />
            <Card className="mt-4 px-4 py-3.5" testId="map-no-areas">
              <Said origin="por-definir">Mapa por definir: ninguna tarea tiene área en tus datos.</Said>
            </Card>
          </>
        )}
        {m.withoutArea.length > 0 && (
          <Fold
            memo={`mapa:${m.project.id}:sin-area`}
            testId="map-without-area"
            title={m.hasAreas ? 'Sin área en el dossier' : 'Todas las tareas'}
            hint={`${m.withoutArea.length} ${m.withoutArea.length === 1 ? 'tarea' : 'tareas'}, en el orden del dossier`}
            flush
          >
            {m.withoutArea.map((t) => (
              <TaskLine key={t.id} t={t} data={data} />
            ))}
          </Fold>
        )}
        {m.areas.length === 0 && m.withoutArea.length === 0 && <Empty>Este proyecto no tiene tareas.</Empty>}
      </Section>
    </Sequence>
    </Fragment>
  )
}
