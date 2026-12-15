import { indexTasks, isClosed } from '../../domain/derive'
import type { ProjectsData, Task } from '../../domain/types'
import { explain, waitersOf } from '../../ui/attention'
import { MONTHS, checkPlan, hours, monthOf, reviewPlan, type PlanAction, type Sprint } from '../../ui/sprint/modelo'
import { stageOf } from '../../ui/view'

/**
 * P90-1B · DEMONSTRATION ONLY (demo-p90.html, never in production). The SIMULATED proposals of the approved
 * prototype (e8c771b: prototipo/plan.ts and prototipo/sprint.tsx), unchanged in their rules: fixed texts and
 * scores standing in for a real model. Nothing calls any service. Every output is marked `from: 'ia'` and
 * stays a proposal until the person approves it, and in this demonstration even the approval is simulated
 * and lives in memory only.
 *
 * The three pillars and their monthly results are the prototype's, written for the same six INVENTED
 * projects (Huerto comunitario, Taller de cerámica, Boletín del barrio…). They are not drawn from anyone's
 * data, and they are never shown in ELYUM.
 */

const WEEKS_PER_MONTH = 4.3

/** Lower case without accents, to compare words (prototype areas.ts `norm`). */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Minutes a task takes for the proposal's budget: the upper estimate, or 2 h when it has none. */
const DEFAULT_MINUTES = 120
const minutesOf = (t: Task) => t.estimate?.maxMinutes ?? (t.estimateHours ? t.estimateHours * 60 : DEFAULT_MINUTES)

export function suggestNorthStars(data: ProjectsData): string[] {
  const named = data.projects.filter((p) => p.objective).map((p) => p.name.toLowerCase())
  return [
    'Que el barrio vea y use tres cosas nuestras: el huerto abierto, el curso probado y el boletín llegando cada mes.',
    named.length >= 2 ? `Tener ${named.slice(0, 2).join(' y ')} funcionando con personas reales antes de marzo.` : 'Tener dos proyectos funcionando con personas reales antes de marzo.',
    'Ordenar lo que ya existe y lanzar una sola cosa bien terminada.',
  ]
}

/** Why each simulated north star matters (same order as suggestNorthStars). */
export const WHY = [
  'Reúne en una dirección lo que ya está en marcha. Cada mes se notará fuera de tu lista: en el huerto, en el taller y en el buzón de los vecinos.',
  'Pone a prueba con personas reales lo que ya tiene objetivo, antes de abrir frentes nuevos.',
  'Menos frentes a la vez: una cosa terminada pesa más que seis empezadas.',
]

/** The simulated purpose of each proposed pillar (the person can rewrite it). */
export const PURPOSE: Record<string, string> = {
  p1: 'Que el huerto pase de proyecto a lugar: con agua, normas y vecinos que lo cuidan.',
  p2: 'Comprobar con personas reales que el curso funciona antes de abrir inscripciones.',
  p3: 'Que el barrio se entere cada mes de lo que pasa en el huerto y en el taller.',
}

interface PillarDraft {
  id: string
  name: string
  results: [string, string, string]
  /** Projects it draws from: all their tasks, or only those whose title has one of the words. */
  from: { project: string; words?: string[] }[]
  /** Words that say a task moves this pillar forward. */
  focus: string[]
}

const DRAFTS: PillarDraft[] = [
  {
    id: 'p1',
    name: 'Abrir el huerto con los vecinos',
    results: ['Agua, turnos y normas decididos', 'Primeros bancales plantados', 'Doce voluntarios con turno fijo'],
    from: [{ project: 'Huerto comunitario' }, { project: 'Boletín del barrio', words: ['vecinos'] }],
    focus: ['riego', 'agua', 'voluntario', 'normas', 'parcela', 'bancal', 'reunion'],
  },
  {
    id: 'p2',
    name: 'Probar el curso de cerámica',
    results: ['Programa, materiales y horno cerrados', 'Sesión piloto con dos personas', 'Primer grupo inscrito'],
    from: [{ project: 'Taller de cerámica' }],
    focus: ['programa', 'sesion', 'horno', 'materiales', 'inscripcion', 'precio', 'probar'],
  },
  {
    id: 'p3',
    name: 'Contarlo cada mes en el boletín',
    results: ['Suscripción funcionando y fecha fija', 'Primer envío con noticias del huerto y del taller', 'Segundo envío con fotos de vecinos'],
    from: [{ project: 'Boletín del barrio' }, { project: 'Taller de cerámica', words: ['anuncio', 'fotografiar'] }, { project: 'Huerto comunitario', words: ['cartel'] }],
    focus: ['suscripcion', 'plantilla', 'cuenta', 'noticias', 'envio', 'anuncio', 'fecha'],
  },
]

const FOLLOW_UP = /^(revisar|documentar|cerrar)\b/i

/**
 * A complete plan to edit, not to build (prototype `proposeStrategy`): north star, three pillars that draw
 * from several projects, actions and their month. Actions are scored by what they contribute, whether they
 * can start and their dependencies; months are filled up to the person's hours.
 */
export function proposeStrategy(data: ProjectsData, hoursPerWeek: number): Sprint {
  const index = indexTasks(data)
  const waiters = waitersOf(data, index)
  const byName = (n: string) => data.projects.find((p) => p.name === n)?.id
  const perPillarMonth = (hoursPerWeek * 60 * WEEKS_PER_MONTH) / DRAFTS.length
  const taken = new Set<string>()
  const actions: PlanAction[] = []
  for (const d of DRAFTS) {
    const pool = d.from.flatMap(({ project, words }) =>
      data.tasks.filter((t) => t.projectId === byName(project) && !isClosed(data, t) && !taken.has(t.id) && (!words || words.some((w) => norm(t.title).includes(w)))),
    )
    const scored = pool
      .map((t) => {
        const ex = explain(data, t, index, waiters)
        // A blocked task enters only when what it waits for can itself start: one step away.
        const near = ex.stage !== 'bloqueada' || ex.causes.every((c) => c.kind === 'espera' && c.tasks.every((w) => stageOf(data, w, index) !== 'bloqueada'))
        const focus = d.focus.filter((w) => norm(t.title).includes(w)).length
        const score = (ex.stage === 'lista' ? 4 : ex.stage === 'en-aprobacion' ? 3 : ex.stage === 'bloqueada' ? 0 : 1.5) + ex.waiters.length * 1.5 + focus * 2 - (FOLLOW_UP.test(t.title) ? 3 : 0)
        const frees = ex.waiters.length ? ` y libera ${ex.waiters.length === 1 ? '1 tarea' : `${ex.waiters.length} tareas`}` : ''
        const reason =
          ex.stage === 'lista'
            ? `Puede empezar ya${frees}.`
            : ex.stage === 'bloqueada'
              ? 'Aporta al pilar, pero espera a otra tarea.'
              : ex.stage === 'en-aprobacion'
                ? 'Está hecha: falta tu visto bueno.'
                : `Aporta al pilar${frees}; antes necesita una decisión tuya.`
        return { t, ex, near, score, reason }
      })
      .filter((x) => x.near)
      .sort((a, b) => b.score - a.score)
    const max = Math.min(9, Math.max(3, Math.round(hoursPerWeek * 1.1) + (hoursPerWeek <= 3 ? 1 : 0)))
    let budget = perPillarMonth * 3
    const chosen: typeof scored = []
    for (const x of scored) {
      if (chosen.length >= max) break
      const m = minutesOf(x.t)
      if (m > budget && chosen.length >= 3) continue
      chosen.push(x)
      budget -= m
    }
    // Dependencies first, then by score: what another chosen task waits for goes before it.
    const ids = new Set(chosen.map((x) => x.t.id))
    const ordered: typeof chosen = []
    const visit = (x: (typeof chosen)[number]) => {
      if (ordered.includes(x)) return
      for (const c of x.ex.causes) if (c.kind === 'espera') for (const w of c.tasks) if (ids.has(w.id)) visit(chosen.find((y) => y.t.id === w.id)!)
      ordered.push(x)
    }
    chosen.forEach(visit)
    // Spread over the three months in dependency order, then move forward whatever does not fit.
    const used = [0, 0, 0]
    ordered.forEach((x, i) => {
      let month = Math.min(2, Math.floor((i * 3) / ordered.length))
      const m = minutesOf(x.t)
      while (month < 2 && used[month] + m > perPillarMonth && used[month] > 0) month++
      used[month] += m
      taken.add(x.t.id)
      actions.push({ id: `${d.id}-${x.t.id}`, pillarId: d.id, taskId: x.t.id, month: MONTHS[month].key, from: 'ia', reason: x.reason })
    })
  }
  return { ...proposeDirection(data), actions, hoursPerWeek }
}

/**
 * The direction only: north star and three pillars with their monthly results, and NO action. The actions
 * and their months need the person's weekly hours, so they are proposed (`proposeStrategy`) only after the
 * person answers that question; until then `hoursPerWeek` is 0, never an assumed figure.
 */
export function proposeDirection(data: ProjectsData): Sprint {
  return {
    status: 'borrador',
    northStar: suggestNorthStars(data)[0],
    northStarFrom: 'ia',
    pillars: DRAFTS.map((d) => ({ id: d.id, name: d.name, from: 'ia', results: { dic: d.results[0], ene: d.results[1], feb: d.results[2] } })),
    actions: [],
    hoursPerWeek: 0,
  }
}

/** The invented projects a pillar draws from, as the simulated proposal defines it (not from its actions). */
export function pillarSources(data: ProjectsData, pillarId: string): string[] {
  const d = DRAFTS.find((x) => x.id === pillarId)
  return (d?.from ?? []).map((f) => data.projects.find((p) => p.name === f.project)?.id).filter((x): x is string => !!x)
}

/** Open tasks a pillar could add, best first, from any project. */
export function candidatesFor(data: ProjectsData, s: Sprint, pillarId: string, n = 8): Task[] {
  const d = DRAFTS.find((x) => x.id === pillarId)
  const index = indexTasks(data)
  const waiters = waitersOf(data, index)
  const inPlan = new Set(s.actions.map((a) => a.taskId))
  return data.tasks
    .filter((t) => !isClosed(data, t) && !inPlan.has(t.id))
    .map((t) => {
      const ex = explain(data, t, index, waiters)
      const focus = d ? d.focus.filter((w) => norm(t.title).includes(w)).length : 0
      return { t, score: focus * 2 + (ex.stage === 'lista' ? 3 : ex.stage === 'bloqueada' ? -2 : 1) + ex.waiters.length - (FOLLOW_UP.test(t.title) ? 3 : 0) }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.t)
}

// ── Grok as an optional adviser (simulated): it observes and never changes anything ──

export interface Observation {
  tone: 'riesgo' | 'desviacion' | 'sobrecarga' | 'incoherencia'
  text: string
}
export const TONE_LABEL: Record<Observation['tone'], string> = { riesgo: 'Riesgo', desviacion: 'Desviación', sobrecarga: 'Sobrecarga', incoherencia: 'Incoherencia' }

export function grokReview(data: ProjectsData, s: Sprint, today: string): Observation[] {
  const out: Observation[] = []
  const check = checkPlan(data, s)
  const loads = reviewPlan(data, s, { hoursOk: true, kept: [] }).loads
  for (const m of check.months) {
    const label = MONTHS.find((x) => x.key === m.month)!.label
    const l = loads.find((x) => x.month === m.month)!
    if (l.known > l.capacity) out.push({ tone: 'sobrecarga', text: `${label} pide unas ${hours(l.known)} y tienes unas ${hours(l.capacity)}. Mueve algo a otro mes o quita una acción.` })
    for (const r of m.results) if (r.note && !r.items.length) out.push({ tone: 'incoherencia', text: `«${r.result}» (${label.toLowerCase()}) no tiene acciones. O falta planificarlo, o ese resultado depende de algo que no está en el plan.` })
  }
  const decisions = check.months[0].results.flatMap((r) => r.items).filter((i) => i.kind === 'decision').length
  if (decisions >= 3) out.push({ tone: 'riesgo', text: `${decisions} acciones de diciembre necesitan antes una decisión tuya. Si no las resuelves la primera semana, diciembre se queda corto.` })
  const { month, before } = monthOf(today)
  const now = MONTHS.findIndex((m) => m.key === month)
  if (!before && s.status === 'aprobado' && now > 0) {
    const late = check.months.slice(0, now).flatMap((m) => m.results.flatMap((r) => r.items)).filter((i) => i.kind !== 'terminada')
    if (late.length) out.push({ tone: 'desviacion', text: `De los meses anteriores ${late.length === 1 ? 'queda 1 acción' : `quedan ${late.length} acciones`} sin terminar. Decide si pasan a este mes o salen del plan.` })
  }
  const per = new Map<string, number>()
  const index = indexTasks(data)
  for (const a of s.actions) {
    const p = index.get(a.taskId)?.projectId
    if (p) per.set(p, (per.get(p) ?? 0) + 1)
  }
  const top = [...per].sort((a, b) => b[1] - a[1])[0]
  if (top && s.actions.length && top[1] / s.actions.length > 0.5) out.push({ tone: 'riesgo', text: `Más de la mitad de las acciones son de «${data.projects.find((p) => p.id === top[0])?.name}». Si ese proyecto se atasca, se atasca el trimestre.` })
  return out
}
