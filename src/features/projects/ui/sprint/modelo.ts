import { blockersOf, indexTasks, isClosed, type RequirementState } from '../../domain/derive'
import type { ProjectsData, Task } from '../../domain/types'
import { blockSummary, causeText, explain, waitersOf, type BlockSummary, type Cause } from '../attention'
import { PERIOD, PERIOD_MONTHS, daysBetween } from '../orientacion'
import { stageOf, type Stage } from '../view'

/**
 * P90-1B · The 90-day sprint as the approved prototype draws it (e8c771b: prototipo/plan.ts, revision.ts and
 * derive.ts), as PURE READINGS of the data and of a sprint held in memory. Nothing here is stored, nothing
 * changes a state, nothing adds a task to a sprint and nothing marks a requirement as met.
 *
 * ELYUM has no stored sprint (that is P90-2): in the app the scenes only show the proposed period with
 * «Por definir». A sprint object exists only in the demonstration, built from invented projects by a
 * SIMULATED proposal (demo/sprint/ia.ts) and kept in memory.
 *
 * The only change from the prototype: the months are the proposed period's (orientacion.ts), so the scenes
 * and the period card can never disagree.
 */

export type Month = 'dic' | 'ene' | 'feb'
export const MONTHS: { key: Month; label: string; short: string; start: string; end: string }[] = PERIOD_MONTHS.map((m) => ({ ...m, key: m.key as Month, short: m.label.slice(0, 3) }))
const WEEKS_PER_MONTH = 4.3

/** Who wrote a piece of the plan. An AI suggestion is never a decision until the person approves the plan. */
export type Source = 'ia' | 'tuya'

export interface Pillar {
  id: string
  name: string
  from: Source
  /** What should be true at the end of each month. */
  results: Record<Month, string>
}

export interface PlanAction {
  id: string
  pillarId: string
  taskId: string
  month: Month
  from: Source
  /** Why it was proposed (simulated AI). */
  reason?: string
}

export interface Sprint {
  status: 'borrador' | 'aprobado'
  northStar: string
  northStarFrom: Source
  pillars: Pillar[]
  actions: PlanAction[]
  /** Hours a week the person has for these projects. */
  hoursPerWeek: number
  approvedAt?: string
}

/** The month a date falls in, or the first month before the sprint starts (and the last after it ends). */
export function monthOf(today: string): { month: Month; before: boolean; after: boolean } {
  if (today < PERIOD.start) return { month: 'dic', before: true, after: false }
  if (today > PERIOD.end) return { month: 'feb', before: false, after: true }
  return { month: MONTHS.find((m) => today >= m.start && today <= m.end)!.key, before: false, after: false }
}

export const daysUntil = daysBetween

/** Minutes of a task: the dossier's upper estimate, or none (never invented). */
export const minutesKnown = (t: Task): number | undefined => t.estimate?.maxMinutes ?? (t.estimateHours ? t.estimateHours * 60 : undefined)
export const hours = (min: number) => `${Math.round((min / 60) * 10) / 10} h`.replace('.', ',')

/** The projects a pillar draws from, from its actions. A pillar is never tied to one project. */
export function projectsOfPillar(data: ProjectsData, s: Sprint, pillarId: string): string[] {
  const index = indexTasks(data)
  return [...new Set(s.actions.filter((a) => a.pillarId === pillarId).map((a) => index.get(a.taskId)?.projectId).filter((x): x is string => !!x))]
}

/** What a planned action is right now, in the kinds the person asked to tell apart. */
export type ActionKind = 'ejecutable' | 'decision' | 'bloqueada' | 'revision' | 'terminada'
export const kindOf = (stage: Stage): ActionKind =>
  stage === 'lista' ? 'ejecutable' : stage === 'en-aprobacion' ? 'revision' : stage === 'bloqueada' ? 'bloqueada' : stage === 'cerrada' ? 'terminada' : 'decision'
export const KIND_LABEL: Record<ActionKind, string> = {
  ejecutable: 'Puedes hacerla',
  decision: 'Necesita tu decisión',
  bloqueada: 'Bloqueada',
  revision: 'Por revisar',
  terminada: 'Terminada',
}

// ── Is the plan coherent? (local calculation) ───────────────────────────────

export interface PlannedItem {
  action: PlanAction
  task: Task
  kind: ActionKind
}

export interface ResultCheck {
  pillarId: string
  result: string
  items: PlannedItem[]
  /** Why the result may not be reached, or undefined when it has work it can do. */
  note?: string
}

export interface MonthCheck {
  month: Month
  capacity: number
  results: ResultCheck[]
}

export interface PlanCheck {
  months: MonthCheck[]
}

export function checkPlan(data: ProjectsData, s: Sprint): PlanCheck {
  const index = indexTasks(data)
  const capacity = Math.round(s.hoursPerWeek * 60 * WEEKS_PER_MONTH)
  const months = MONTHS.map((m): MonthCheck => {
    const acts = s.actions.filter((a) => a.month === m.key)
    const results = s.pillars.map((p): ResultCheck => {
      const items = acts
        .filter((a) => a.pillarId === p.id)
        .flatMap((action) => {
          const task = index.get(action.taskId)
          return task ? [{ action, task, kind: kindOf(stageOf(data, task, index)) }] : []
        })
      const open = items.filter((i) => i.kind !== 'terminada')
      const note = !items.length
        ? 'Falta planificarlo: no hay ninguna acción para este resultado.'
        : open.length && open.every((i) => i.kind === 'bloqueada')
          ? 'Todas sus acciones están bloqueadas: no se alcanzará sin resolver antes lo que esperan.'
          : open.length && !open.some((i) => i.kind === 'ejecutable' || i.kind === 'revision')
            ? `Necesita antes ${open.length === 1 ? 'una decisión tuya' : `${open.length} decisiones tuyas`}.`
            : undefined
      return { pillarId: p.id, result: p.results[m.key], items, ...(note ? { note } : {}) }
    })
    return { month: m.key, capacity, results }
  })
  return { months }
}

// ── What deserves a look before starting (prototype revision.ts) ────────────

/**
 * Three weights, kept apart:
 *  - informativa: a reserve the person can accept (e.g. availability not confirmed).
 *  - decision: a pending decision that affects execution (a condition to confirm, an unclear state).
 *  - corregir: an inconsistency; as it stands the plan does not reach that result.
 */
export type Severity = 'informativa' | 'decision' | 'corregir'
export const SEVERITY_LABEL: Record<Severity, string> = {
  informativa: 'Reserva que puedes aceptar',
  decision: 'Decisión pendiente',
  corregir: 'Corrige el plan',
}

export interface MonthLoad {
  month: Month
  /** Minutes of the open planned tasks that have an estimate. Tasks without one are counted apart, never invented. */
  known: number
  unestimated: number
  capacity: number
}

/** A planned action, where it is, and what it needs (in the engine's own words). */
export interface PlannedNeed {
  task: Task
  month: Month
  pillarId: string
  stage: Stage
  causes: Cause[]
}

/** One way out of an «alguna» requirement, as written: another task or a condition, with its state. */
export type DepOption =
  | { kind: 'tarea'; task: Task; state: RequirementState; inPlan: boolean }
  | { kind: 'condicion'; literal: string; state: RequirementState; index: number }
  | { kind: 'desconocida'; id: string; state: RequirementState }

/**
 * A dependency RECORD: something outside the sprint that one planned action needs. Several records can
 * affect the same action, so records and actions are always counted apart (`affectedActions`).
 *  - `todas`: a task the action cannot do without: a dependency, an option of a «todas» requirement, or
 *    the only way left of an «alguna» (the others marked as not met).
 *  - `alguna`: an alternative with more than one way still open. `options` keeps the WHOLE group as
 *    written, tasks and conditions, so a task there is one way out and never shown as indispensable:
 *    confirming one of its conditions is enough.
 */
export interface OutsideDep {
  key: string
  mode: 'todas' | 'alguna'
  /** The tasks outside the sprint in this record (for `alguna`, the ways that are tasks). */
  tasks: Task[]
  /** The requirement's whole group of ways, with their state (empty for a plain dependency). */
  options: DepOption[]
  /** The requirement as written, and its id (absent for a plain dependency). */
  literal?: string
  requirementId?: string
  forTask: Task
  month: Month
  pillarId: string
  /** The person chose to keep it outside: still listed, as an accepted reserve. */
  kept: boolean
}

/** Distinct planned actions affected by some records (one action can have several). */
export const affectedActions = (deps: OutsideDep[]) => new Set(deps.map((d) => d.forTask.id)).size

export interface PlanGap {
  month: Month
  pillarId?: string
  kind: 'sobrecarga' | 'sin-acciones' | 'todo-bloqueado'
}

export interface Review {
  check: PlanCheck
  loads: MonthLoad[]
  hoursConfirmed: boolean
  gaps: PlanGap[]
  decisions: PlannedNeed[]
  unclear: PlannedNeed[]
  outside: OutsideDep[]
}

const DECISION_CAUSES = new Set<Cause['kind']>(['comprobar', 'no-cumplido', 'descartada', 'visto-bueno'])

export function reviewPlan(data: ProjectsData, sp: Sprint, opts: { hoursOk: boolean; kept: string[] }): Review {
  const index = indexTasks(data)
  const waiters = waitersOf(data, index)
  const check = checkPlan(data, sp)
  const inPlan = new Set(sp.actions.map((a) => a.taskId))
  const capacity = check.months[0]?.capacity ?? 0

  const loads: MonthLoad[] = MONTHS.map((m) => {
    const tasks = sp.actions.filter((a) => a.month === m.key).map((a) => index.get(a.taskId)).filter((t): t is Task => !!t && !isClosed(data, t))
    return { month: m.key, known: tasks.reduce((a, t) => a + (minutesKnown(t) ?? 0), 0), unestimated: tasks.filter((t) => minutesKnown(t) === undefined).length, capacity }
  })

  const gaps: PlanGap[] = []
  for (const l of loads) if (l.known > l.capacity) gaps.push({ month: l.month, kind: 'sobrecarga' })
  for (const m of check.months)
    for (const r of m.results) {
      if (!r.items.length) gaps.push({ month: m.month, pillarId: r.pillarId, kind: 'sin-acciones' })
      else if (/^Todas sus acciones están bloqueadas/.test(r.note ?? '')) gaps.push({ month: m.month, pillarId: r.pillarId, kind: 'todo-bloqueado' })
    }

  const decisions: PlannedNeed[] = []
  const unclear: PlannedNeed[] = []
  const outside: OutsideDep[] = []
  for (const m of MONTHS)
    for (const a of sp.actions.filter((x) => x.month === m.key)) {
      const t = index.get(a.taskId)
      if (!t || isClosed(data, t)) continue
      const ex = explain(data, t, index, waiters)
      const base = { task: t, month: a.month, pillarId: a.pillarId, stage: ex.stage }
      const dec = ex.causes.filter((c) => DECISION_CAUSES.has(c.kind))
      if (dec.length) decisions.push({ ...base, causes: dec })
      const est = ex.causes.filter((c) => c.kind === 'estado')
      if (est.length) unclear.push({ ...base, causes: est })

      // Dependencies outside the sprint, read from the requirements themselves so that a mandatory one and
      // a set of alternatives are never confused, and no way out of an alternative is lost (F10-01).
      const b = blockersOf(data, t, index)
      const add = (mode: OutsideDep['mode'], tasks: Task[], extra: Partial<OutsideDep> = {}) => {
        const key = `${t.id}>${extra.requirementId ?? ''}>${tasks.map((x) => x.id).join('|')}`
        if (!outside.some((o) => o.key === key)) outside.push({ key, mode, tasks, options: [], forTask: t, month: a.month, pillarId: a.pillarId, kept: opts.kept.includes(key), ...extra })
      }
      const outsideOpen = (x: Task) => !inPlan.has(x.id) && !isClosed(data, x)
      for (const w of b.waiting) if (outsideOpen(w)) add('todas', [w])
      for (const r of b.requirements) {
        const group: DepOption[] = r.options.map((o, i) =>
          o.option.kind === 'condicion'
            ? { kind: 'condicion', literal: o.option.literal, state: o.state, index: i }
            : o.task
              ? { kind: 'tarea', task: o.task, state: o.state, inPlan: inPlan.has(o.task.id) }
              : { kind: 'desconocida', id: o.option.taskId.replace(/^src:/, ''), state: o.state },
        )
        const extra = { options: group, literal: r.requirement.literal, requirementId: r.requirement.id }
        const open = group.filter((o) => o.state !== 'cumplido')
        if (r.requirement.mode === 'alguna') {
          // A way already in the sprint covers it; a way marked as not met is no longer a way out.
          if (group.some((o) => o.kind === 'tarea' && o.inPlan && o.state !== 'no-cumplido')) continue
          const viable = open.filter((o) => o.state !== 'no-cumplido')
          const out = viable.flatMap((o) => (o.kind === 'tarea' && outsideOpen(o.task) ? [o.task] : []))
          if (!out.length) continue
          if (viable.length > 1) add('alguna', out, extra)
          else if (!b.waiting.includes(out[0])) add('todas', out, extra)
        } else
          for (const o of open) if (o.kind === 'tarea' && o.state !== 'no-cumplido' && outsideOpen(o.task) && !b.waiting.includes(o.task)) add('todas', [o.task], extra)
      }
    }

  return { check, loads, hoursConfirmed: opts.hoursOk, gaps, decisions, unclear, outside }
}

/** One category of «Qué conviene revisar», only when it applies to the current data. */
export interface Category {
  id: 'horas' | 'plan' | 'decisiones' | 'fuera' | 'alternativas' | 'estados'
  title: string
  severity: Severity
  /** Records listed in the category (for the two dependency categories: dependency records). */
  count: number
  /** For the dependency categories: distinct planned actions those records affect. */
  actions?: number
}

export function categoriesOf(r: Review): Category[] {
  const out: Category[] = []
  if (r.gaps.length) out.push({ id: 'plan', title: 'El plan no llega a algún resultado', severity: 'corregir', count: r.gaps.length })
  const must = r.outside.filter((o) => o.mode === 'todas')
  if (must.length) out.push({ id: 'fuera', title: 'Dependencias indispensables fuera del sprint', severity: must.some((o) => !o.kept) ? 'corregir' : 'informativa', count: must.length, actions: affectedActions(must) })
  const alt = r.outside.filter((o) => o.mode === 'alguna')
  if (alt.length) out.push({ id: 'alternativas', title: 'Alternativas fuera del sprint: basta con una', severity: alt.some((o) => !o.kept) ? 'decision' : 'informativa', count: alt.length, actions: affectedActions(alt) })
  if (r.decisions.length) out.push({ id: 'decisiones', title: 'Decisiones o condiciones pendientes', severity: 'decision', count: r.decisions.length })
  if (r.unclear.length) out.push({ id: 'estados', title: 'Información cuyo estado no está aclarado', severity: 'decision', count: r.unclear.length })
  if (!r.hoursConfirmed) out.push({ id: 'horas', title: 'Disponibilidad todavía sin confirmar', severity: 'informativa', count: 1 })
  return out
}

/** «5 dependencias · 4 acciones»: records and the distinct actions they affect, never mixed. */
export const recordsText = (records: number, actions: number, noun = 'dependencia') =>
  `${records === 1 ? `1 ${noun}` : `${records} ${noun}s`} · ${actions === 1 ? '1 acción' : `${actions} acciones`}`

/** The specific reasons of a planned action, in the engine's words. */
export const needText = (n: PlannedNeed) => n.causes.map(causeText).join(' ')

/** One short orientation for a month: what needs attention, summed up once instead of under every result. */
export function monthOrientation(r: Review, month: Month, pillars: number): string {
  const parts: string[] = []
  const gaps = r.gaps.filter((g) => g.month === month)
  if (gaps.some((g) => g.kind === 'sobrecarga')) parts.push('Hay más trabajo estimado que horas disponibles.')
  const empty = gaps.filter((g) => g.kind === 'sin-acciones').length
  if (empty) parts.push(empty === 1 ? 'Un resultado no tiene ninguna acción.' : `${empty} resultados no tienen ninguna acción.`)
  const blocked = gaps.filter((g) => g.kind === 'todo-bloqueado').length
  if (blocked) parts.push(blocked === 1 ? 'Un resultado tiene todas sus acciones bloqueadas.' : `${blocked} resultados tienen todas sus acciones bloqueadas.`)
  const mc = r.check.months.find((m) => m.month === month)!
  const waiting = mc.results.filter((x) => /^Necesita antes/.test(x.note ?? '')).length
  if (waiting) parts.push(`${waiting === pillars ? `Los ${pillars}` : `${waiting} de ${pillars}`} ${waiting === 1 ? 'resultado necesita' : 'resultados necesitan'} antes alguna decisión tuya.`)
  // Distinct actions, not dependency records: one action can wait for several tasks.
  const here = r.outside.filter((o) => o.month === month && !o.kept)
  const must = affectedActions(here.filter((o) => o.mode === 'todas'))
  if (must) parts.push(must === 1 ? 'Una acción espera una tarea indispensable que no está en el sprint.' : `${must} acciones esperan tareas indispensables que no están en el sprint.`)
  const alt = affectedActions(here.filter((o) => o.mode === 'alguna'))
  if (alt) parts.push(alt === 1 ? 'Una acción tiene alternativas fuera del sprint: basta con una.' : `${alt} acciones tienen alternativas fuera del sprint: basta con una en cada una.`)
  if (!parts.length) return 'Cada resultado tiene al menos una acción que puedes hacer o revisar.'
  return `${parts.join(' ')} Abre un resultado para ver qué le falta.`
}

// ── After the approval: where to continue (prototype derive.ts) ─────────────

export interface PlannedTask {
  action: PlanAction
  task: Task
  pillar: Pillar
  stage: Stage
}

export function planned(data: ProjectsData, s: Sprint, month?: Month): PlannedTask[] {
  const index = indexTasks(data)
  return s.actions
    .filter((a) => !month || a.month === month)
    .flatMap((a) => {
      const task = index.get(a.taskId)
      const pillar = s.pillars.find((p) => p.id === a.pillarId)
      return task && pillar ? [{ action: a, task, pillar, stage: stageOf(data, task, index) }] : []
    })
}

/** What the person needs before starting, in one sentence (or none when nothing stops it). */
export function needs(data: ProjectsData, t: Task): string | undefined {
  const ex = explain(data, t)
  return ex.causes.length ? ex.causes.map(causeText).join(' ') : undefined
}

/**
 * «Continúa aquí»: one action or decision, chosen by explicit rules that can be checked against the plan,
 * never by an invented priority. The rule used is returned to be shown as it is.
 *  1. Before the sprint starts: a December decision that can be taken now, in plan order.
 *  2. During the sprint, in the current month and in plan order: the first action that can be done now;
 *     else the first that waits for the person's approval; else the first that needs a decision; else the
 *     first blocked one, with what it waits for.
 */
export interface Focus {
  kind: 'hacer' | 'visto-bueno' | 'decidir' | 'preparar' | 'esperar' | 'empieza' | 'nada'
  item?: PlannedTask
  month: Month
  rule: string
  /** For a blocked item: what really blocks it (other tasks, a condition, or several), never assumed (F10-02). */
  block?: BlockSummary
}

/** What blocks an action, said from its real cause: other tasks only, a condition or discarded work, or several. */
const BLOCK_RULE: Record<BlockSummary, string> = {
  tareas: 'espera a otras tareas: resuelve antes lo que espera.',
  condiciones: 'la frena una condición que no se cumple o algo que se descartó, no otra tarea: ábrela para decidir.',
  varias: 'no puede avanzar todavía, y no por una sola causa: ábrela para ver qué la frena.',
}

const DECIDE = new Set<Stage>(['por-clasificar', 'por-verificar'])

export function focusNow(data: ProjectsData, s: Sprint, today: string): Focus {
  const { month, before, after } = monthOf(today)
  const label = MONTHS.find((m) => m.key === month)!.label.toLowerCase()
  const open = planned(data, s, month).filter((p) => p.stage !== 'cerrada')
  const noPriority = 'No hay una prioridad decidida entre tus acciones: sigo el orden del plan.'
  if (after) return { kind: 'nada', month, rule: 'El sprint terminó el 28 de febrero.' }
  if (before) {
    const prep = open.find((p) => DECIDE.has(p.stage))
    if (prep) return { kind: 'preparar', item: prep, month, rule: `Es la primera decisión pendiente de diciembre en el orden del plan. Puedes tomarla antes de empezar; las tareas de diciembre empiezan el 1 de diciembre. ${noPriority}` }
    if (open[0]) return { kind: 'empieza', item: open[0], month, rule: `Es la primera acción de diciembre en el orden del plan. Empieza el 1 de diciembre, no hoy. ${noPriority}` }
    return { kind: 'nada', month, rule: 'Diciembre no tiene acciones abiertas.' }
  }
  const pick = (kind: Focus['kind'], item: PlannedTask | undefined, rule: string): Focus | undefined => (item ? { kind, item, month, rule: `${rule} ${noPriority}` } : undefined)
  return (
    pick('hacer', open.find((p) => p.stage === 'lista'), `Es la primera acción de ${label} que se puede hacer ya.`) ??
    pick('visto-bueno', open.find((p) => p.stage === 'en-aprobacion'), `Ninguna acción de ${label} se puede hacer ya; esta solo espera tu visto bueno.`) ??
    pick('decidir', open.find((p) => DECIDE.has(p.stage)), `Ninguna acción de ${label} se puede hacer ya. Esta es la primera que necesita una decisión tuya.`) ??
    blocked(open[0]) ?? { kind: 'nada', month, rule: `Todas las acciones de ${label} están terminadas.` }
  )
  function blocked(item: PlannedTask | undefined): Focus | undefined {
    if (!item) return undefined
    const block = blockSummary([explain(data, item.task).causes]) ?? 'varias'
    return { kind: 'esperar', item, month, block, rule: `Ninguna acción de ${label} se puede hacer ya ni depende solo de una decisión tuya. Esta es la primera en el orden del plan y ${BLOCK_RULE[block]} ${noPriority}` }
  }
}

/** The person approves (in the demonstration: a simulated approval, in memory). */
export const approve = (s: Sprint, at: string): Sprint => ({ ...s, status: 'aprobado', northStarFrom: 'tuya', pillars: s.pillars.map((p) => ({ ...p, from: 'tuya' })), actions: s.actions.map((a) => ({ ...a, from: 'tuya' })), approvedAt: at })
