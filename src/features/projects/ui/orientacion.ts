import { indexTasks, isClosed } from '../domain/derive'
import { elyumDossierKey } from '../domain/operations'
import type { Project, ProjectsData, Task } from '../domain/types'
import { currentValues, type DossierField } from '../import/plan'
import { explain, waitersOf, type Cause, type Way } from './attention'
import { stageOf, type Stage } from './view'

/**
 * P90-1 · Orientation layer, READ ONLY. Pure functions over the stored data: nothing here writes,
 * stores, ranks or invents. Three kinds of information, always kept apart on screen:
 *  - DOSSIER (confirmed): objective, expected results, areas, titles, IDs, statuses, requirements.
 *  - CALCULATION: stage, causes, who waits for whom, counts, the day of the period.
 *  - TO DEFINE: what the data does not say («Por definir»). There are no AI suggestions in P90-1.
 */

// ── The 90-day period ───────────────────────────────────────────────────────

/**
 * The planned sprint: 1 Dec 2026 – 28 Feb 2027 (90 days). A NEW plan, separate from the historic cycle
 * stored in the data (`data.cycle`), which is neither read nor changed here. There is no stored plan yet:
 * its content (north star, pillars, actions) is «por definir» until a later phase.
 */
export const PERIOD = { start: '2026-12-01', end: '2027-02-28' } as const

export const PERIOD_MONTHS = [
  { key: 'dic', label: 'Diciembre', start: '2026-12-01', end: '2026-12-31' },
  { key: 'ene', label: 'Enero', start: '2027-01-01', end: '2027-01-31' },
  { key: 'feb', label: 'Febrero', start: '2027-02-01', end: '2027-02-28' },
] as const

const DAY = 86_400_000
const utc = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))
/** Whole days from `a` to `b` (both YYYY-MM-DD). */
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / DAY)

export interface PeriodState {
  phase: 'antes' | 'en-curso' | 'terminado'
  /** Day of the period, 1…90, while it runs. */
  day?: number
  total: number
  /** Days until it starts (before) or until it ends, counting today (while it runs). */
  daysLeft: number
  months: { key: string; label: string; state: 'pasado' | 'actual' | 'futuro' }[]
}

/** Where `today` (YYYY-MM-DD, the device's local date) falls in the period. */
export function periodState(today: string): PeriodState {
  const total = daysBetween(PERIOD.start, PERIOD.end) + 1
  const months = PERIOD_MONTHS.map((m) => ({ key: m.key, label: m.label, state: (today > m.end ? 'pasado' : today < m.start ? 'futuro' : 'actual') as 'pasado' | 'actual' | 'futuro' }))
  if (today < PERIOD.start) return { phase: 'antes', total, daysLeft: daysBetween(today, PERIOD.start), months }
  if (today > PERIOD.end) return { phase: 'terminado', total, daysLeft: 0, months }
  return { phase: 'en-curso', day: daysBetween(PERIOD.start, today) + 1, total, daysLeft: daysBetween(today, PERIOD.end) + 1, months }
}

/** The device's local date, YYYY-MM-DD. */
export const localToday = () => new Date().toLocaleDateString('sv-SE')

// ── Where each value comes from (P90-F02) ───────────────────────────────────

/**
 * Where a value shown on screen comes from, proved from the stored data only:
 *  - `dossier`: the value the last import derived (`origin.snapshot`), unchanged since.
 *  - `cambiado`: the task came from a dossier, but this value is no longer what the import wrote.
 *  - `elyum`: written in ELYUM (a task or project created there: the import always records an origin).
 *  - `sin-confirmar`: the data cannot prove it either way (e.g. an import with no snapshot).
 */
export type Provenance = 'dossier' | 'cambiado' | 'elyum' | 'sin-confirmar'

export interface FieldProvenance {
  origin: Provenance
  /** The value the import wrote, when it is known and differs from the current one. */
  original?: unknown
  /** True when the import's value is known (a snapshot exists), even if it is empty. */
  knowsOriginal: boolean
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** Provenance of one dossier field of a task, comparing the current value with the import's snapshot. Reads only. */
export function fieldProvenance(t: Task, field: DossierField): FieldProvenance {
  if (!t.origin) return { origin: 'elyum', knowsOriginal: false }
  const snap = t.origin.snapshot
  if (!snap) return { origin: 'sin-confirmar', knowsOriginal: false }
  const original = snap[field]
  return same(currentValues(t)[field], original) ? { origin: 'dossier', knowsOriginal: true } : { origin: 'cambiado', original, knowsOriginal: true }
}

/**
 * Provenance of a project's objective. Only two writers exist: creating a project in ELYUM (its dossier key
 * is `elyum:<id>`) and an import that creates the project (it records `origin` when the dossier says where).
 */
export function objectiveProvenance(p: Project): Provenance {
  if (p.dossier === elyumDossierKey(p.id)) return 'elyum'
  return p.origin ? 'dossier' : 'sin-confirmar'
}

/** Expected results: no operation or import records where they come from, so it is never claimed. */
export const resultsProvenance = (): Provenance => 'sin-confirmar'

// ── The project map ─────────────────────────────────────────────────────────

export interface MapArea {
  /** The area exactly as stored. */
  name: string
  /** Where the area of its tasks comes from: one provenance if all agree, `sin-confirmar` otherwise. */
  origin: Provenance
  tasks: Task[]
  /** Calculation: open tasks by stage, closed ones apart. */
  open: number
  closed: number
  byStage: Partial<Record<Stage, number>>
}

export interface ProjectMap {
  project: Project
  /** The objective, if any («Por definir» otherwise), with where it comes from. */
  objective?: string
  objectiveOrigin: Provenance
  /** The expected results, as stored. Never linked to areas or tasks: the data does not say how. */
  results: string[]
  resultsOrigin: Provenance
  /** Dossier: one block per area, in the order the tasks appear. */
  areas: MapArea[]
  /** Tasks whose dossier gives no area. */
  withoutArea: Task[]
  /** Whether the data gives the map any structure (at least one area). */
  hasAreas: boolean
}

export function projectMapOf(data: ProjectsData, projectId: string): ProjectMap | undefined {
  const project = data.projects.find((p) => p.id === projectId)
  if (!project) return undefined
  const index = indexTasks(data)
  const tasks = data.tasks.filter((t) => t.projectId === projectId)
  const areas = new Map<string, MapArea>()
  const withoutArea: Task[] = []
  for (const t of tasks) {
    const name = t.area?.trim()
    if (!name) {
      withoutArea.push(t)
      continue
    }
    const from = fieldProvenance(t, 'area').origin
    const a = areas.get(name) ?? { name, origin: from, tasks: [], open: 0, closed: 0, byStage: {} }
    if (a.origin !== from) a.origin = 'sin-confirmar'
    a.tasks.push(t)
    const st = stageOf(data, t, index)
    if (st === 'cerrada') a.closed++
    else {
      a.open++
      a.byStage[st] = (a.byStage[st] ?? 0) + 1
    }
    areas.set(name, a)
  }
  const objective = project.objective?.trim()
  return {
    project,
    ...(objective ? { objective } : {}),
    objectiveOrigin: objectiveProvenance(project),
    results: project.expectedResults.map((r) => r.trim()).filter(Boolean),
    resultsOrigin: resultsProvenance(),
    areas: [...areas.values()],
    withoutArea,
    hasAreas: areas.size > 0,
  }
}

// ── The reading card of one task ────────────────────────────────────────────

export interface TaskReading {
  task: Task
  project?: Project
  /** Calculation, from the engine. */
  stage: Stage
  causes: Cause[]
  /** Open tasks that wait directly for this one (calculation from the dossier's dependencies). */
  waiters: Task[]
  /** Open tasks this one needs in every case (calculation). */
  mustWait: Task[]
  /** Groups of alternatives («alguna»): any one way of a group is enough. Kept as the engine gives them. */
  alternatives: Way[][]
  closed: boolean
}

export function taskReadingOf(data: ProjectsData, taskId: string): TaskReading | undefined {
  const task = data.tasks.find((t) => t.id === taskId)
  if (!task) return undefined
  const index = indexTasks(data)
  const waiters = waitersOf(data, index)
  const ex = explain(data, task, index, waiters)
  const waits = ex.causes.flatMap((c) => (c.kind === 'espera' ? [c] : []))
  return {
    task,
    project: data.projects.find((p) => p.id === task.projectId),
    stage: ex.stage,
    causes: ex.causes,
    waiters: ex.waiters,
    mustWait: [...new Set(waits.flatMap((c) => c.tasks))],
    alternatives: waits.flatMap((c) => c.groups),
    closed: isClosed(data, task),
  }
}
