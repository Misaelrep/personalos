import { blockersOf, indexTasks, isClosed } from '../../domain/derive'
import type { ProjectsData, Task } from '../../domain/types'
import { causeText, explain, waitersOf, type Cause } from '../attention'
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

/** A task outside the sprint that a planned action needs. `alguna`: one of the alternatives is enough. */
export interface OutsideDep {
  key: string
  mode: 'todas' | 'alguna'
  tasks: Task[]
  forTask: Task
  month: Month
  pillarId: string
  /** The person chose to keep it outside: still listed, as an accepted reserve. */
  kept: boolean
}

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

      // Dependencies outside the sprint, read from the requirements themselves so that
      // a mandatory one and a set of alternatives are never confused.
      const b = blockersOf(data, t, index)
      const add = (mode: OutsideDep['mode'], tasks: Task[]) => {
        const key = `${t.id}>${tasks.map((x) => x.id).join('|')}`
        if (!outside.some((o) => o.key === key)) outside.push({ key, mode, tasks, forTask: t, month: a.month, pillarId: a.pillarId, kept: opts.kept.includes(key) })
      }
      for (const w of b.waiting) if (!inPlan.has(w.id) && !isClosed(data, w)) add('todas', [w])
      for (const r of b.requirements) {
        const open = r.options.filter((o) => o.state !== 'cumplido' && o.state !== 'no-cumplido' && o.task).map((o) => o.task!)
        if (r.requirement.mode === 'alguna' && r.options.length > 1) {
          if (open.some((x) => inPlan.has(x.id)) || r.state === 'cumplido') continue
          const out = open.filter((x) => !isClosed(data, x))
          if (out.length) add('alguna', out)
        } else for (const x of open) if (!inPlan.has(x.id) && !isClosed(data, x) && !b.waiting.includes(x)) add('todas', [x])
      }
    }

  return { check, loads, hoursConfirmed: opts.hoursOk, gaps, decisions, unclear, outside }
}

/** One category of «Qué conviene revisar», only when it applies to the current data. */
export interface Category {
  id: 'horas' | 'plan' | 'decisiones' | 'fuera' | 'estados'
  title: string
  severity: Severity
  count: number
}

export function categoriesOf(r: Review): Category[] {
  const out: Category[] = []
  if (r.gaps.length) out.push({ id: 'plan', title: 'El plan no llega a algún resultado', severity: 'corregir', count: r.gaps.length })
  const pending = r.outside.filter((o) => !o.kept).length
  if (r.outside.length) out.push({ id: 'fuera', title: 'Dependencias indispensables fuera del sprint', severity: pending ? 'corregir' : 'informativa', count: r.outside.length })
  if (r.decisions.length) out.push({ id: 'decisiones', title: 'Decisiones o condiciones pendientes', severity: 'decision', count: r.decisions.length })
  if (r.unclear.length) out.push({ id: 'estados', title: 'Información cuyo estado no está aclarado', severity: 'decision', count: r.unclear.length })
  if (!r.hoursConfirmed) out.push({ id: 'horas', title: 'Disponibilidad todavía sin confirmar', severity: 'informativa', count: 1 })
  return out
}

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
  const out = r.outside.filter((o) => o.month === month && !o.kept).length
  if (out) parts.push(out === 1 ? 'Una acción espera una tarea que no está en el sprint.' : `${out} acciones esperan tareas que no están en el sprint.`)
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
    pick('esperar', open[0], `Todas las acciones de ${label} esperan a otras tareas. Esta es la primera; resuelve antes lo que espera.`) ?? { kind: 'nada', month, rule: `Todas las acciones de ${label} están terminadas.` }
  )
}

/** The person approves (in the demonstration: a simulated approval, in memory). */
export const approve = (s: Sprint, at: string): Sprint => ({ ...s, status: 'aprobado', northStarFrom: 'tuya', pillars: s.pillars.map((p) => ({ ...p, from: 'tuya' })), actions: s.actions.map((a) => ({ ...a, from: 'tuya' })), approvedAt: at })
