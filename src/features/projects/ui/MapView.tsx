import { Fragment } from 'react'
import { Inline } from './inline'
import { Label } from '../../../components/ui/Label'
import { displayRef } from '../domain/ids'
import type { ProjectsData, Task } from '../domain/types'
import { Card, Empty, Mono, RowLink, Section, StageChip, Title, TopBar } from './parts'
import { projectMapOf, type MapArea } from './orientacion'
import { Fold, OriginLegend, OriginTag, Said } from './OrientationParts'
import { STAGES, stageOf, type Stage } from './view'

/**
 * P90-1 · MAPA DEL PROYECTO. Read-only. Only what the dossier gives: the objective, the expected
 * results and the areas, each as written. The data does not say which area or task leads to which
 * result, so they are never linked. Each task opens its reading card.
 */

export const readingHref = (t: Task) => `#/ficha/${encodeURIComponent(t.id)}`
export const mapHref = (projectId: string) => `#/mapa/${encodeURIComponent(projectId)}`

function TaskLine({ t, data }: { t: Task; data: ProjectsData }) {
  return (
    <RowLink href={readingHref(t)} testId="map-task">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Mono>{displayRef(t) ?? 'sin ID'}</Mono>
          <p className="mt-0.5 text-[15px] leading-[1.4] text-ink"><Inline text={t.title} /></p>
        </div>
        <StageChip stage={stageOf(data, t)} />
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
  // Keyed by what it shows: going from one to another starts with every block closed again.
  return (
    <Fragment key={projectId}>
      <TopBar back={`#/proyecto/${encodeURIComponent(project.id)}`} backLabel={project.name} />
      <Title kicker={<Label>Mapa del proyecto</Label>}>
        <Inline text={project.name} />
      </Title>
      <OriginLegend />

      <Section label="Objetivo">
        <Card className="px-4 py-3.5" testId="map-objective">
          {m.objective ? (
            <Said origin="dossier"><Inline text={m.objective} /></Said>
          ) : (
            <Said origin="por-definir">Objetivo por definir: el dossier no lo indica.</Said>
          )}
        </Card>
      </Section>

      <Section label="Resultados esperados" count={m.results.length || undefined}>
        <Card className="px-4 py-3.5" testId="map-results">
          {m.results.length ? (
            <>
              <OriginTag origin="dossier" />
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[15px] leading-[1.45] text-ink">
                {m.results.map((r, i) => (
                  <li key={i} data-testid="map-result"><Inline text={r} /></li>
                ))}
              </ul>
              <p className="mt-3 text-[12.5px] leading-[1.45] text-ink-3">El dossier no dice qué áreas o tareas llevan a cada resultado, así que no se enlazan.</p>
            </>
          ) : (
            <Said origin="por-definir">Resultados por definir: el dossier no los indica.</Said>
          )}
        </Card>
      </Section>

      <Section label="Áreas" count={m.areas.length || undefined}>
        {m.hasAreas ? (
          <div data-testid="map-areas">
            <p className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-[13px] leading-[1.45] text-ink-3">
              <span className="inline-flex items-center gap-1.5"><OriginTag origin="dossier" /> nombres de las áreas</span>
              <span className="inline-flex items-center gap-1.5"><OriginTag origin="calculo" /> recuentos</span>
            </p>
            {m.areas.map((a) => (
              <Fold key={a.name} testId="map-area" title={<Inline text={a.name} />} hint={areaHint(a)}>
                <Card className="overflow-hidden">
                  {a.tasks.map((t) => (
                    <TaskLine key={t.id} t={t} data={data} />
                  ))}
                </Card>
              </Fold>
            ))}
          </div>
        ) : (
          <Card className="px-4 py-3.5" testId="map-no-areas">
            <Said origin="por-definir">Mapa por definir: el dossier no agrupa las tareas en áreas.</Said>
          </Card>
        )}
        {m.withoutArea.length > 0 && (
          <Fold
            testId="map-without-area"
            title={m.hasAreas ? 'Sin área en el dossier' : 'Todas las tareas'}
            hint={`${m.withoutArea.length} ${m.withoutArea.length === 1 ? 'tarea' : 'tareas'}, en el orden del dossier`}
          >
            <Card className="overflow-hidden">
              {m.withoutArea.map((t) => (
                <TaskLine key={t.id} t={t} data={data} />
              ))}
            </Card>
          </Fold>
        )}
        {m.areas.length === 0 && m.withoutArea.length === 0 && <Empty>Este proyecto no tiene tareas.</Empty>}
      </Section>
    </Fragment>
  )
}
