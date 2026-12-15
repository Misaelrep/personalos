import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { indexTasks, isClosed } from './domain/derive'
import { blockersOf } from './domain/derive'
import { demoP90 } from './demo/p90-data'
import { candidatesFor, grokReview, proposeDirection, proposeStrategy, suggestNorthStars } from './demo/sprint/ia'
import { setCondition } from './domain/ops'
import type { ProjectsData, Requirement, Task } from './domain/types'
import { stageOf } from './ui/view'
import { SprintLectura } from './ui/sprint/Lectura'
import { MONTHS, affectedActions, approve, categoriesOf, checkPlan, focusNow, monthOf, monthOrientation, planned, recordsText, reviewPlan, type Sprint } from './ui/sprint/modelo'

/**
 * P90-1B · The 90-day sprint design. The app shows read-only scenes with «Por definir» (no stored sprint);
 * the demonstration runs the prototype's SIMULATED proposal over its six invented projects, in memory.
 */

const freeze = <T>(x: T): T => {
  if (x && typeof x === 'object') {
    Object.freeze(x)
    for (const v of Object.values(x)) freeze(v)
  }
  return x
}

describe('P90-1B · sprint readings (modelo.ts)', () => {
  it('places a date in the proposed period, or before/after it', () => {
    expect(monthOf('2026-11-20')).toEqual({ month: 'dic', before: true, after: false })
    expect(monthOf('2026-12-15')).toEqual({ month: 'dic', before: false, after: false })
    expect(monthOf('2027-01-31')).toEqual({ month: 'ene', before: false, after: false })
    expect(monthOf('2027-02-28')).toEqual({ month: 'feb', before: false, after: false })
    expect(monthOf('2027-03-01')).toEqual({ month: 'feb', before: false, after: true })
    expect(MONTHS.map((m) => m.short)).toEqual(['Dic', 'Ene', 'Feb'])
  })

  it('never changes the data it reads', () => {
    const data = freeze(demoP90())
    const sp = freeze(proposeStrategy(data, 6))
    expect(() => {
      checkPlan(data, sp)
      const r = reviewPlan(data, sp, { hoursOk: false, kept: [] })
      categoriesOf(r)
      focusNow(data, sp, '2026-12-15')
      planned(data, sp, 'ene')
      grokReview(data, sp, '2026-12-15')
      candidatesFor(data, sp, 'p1')
      approve(sp, '2026-12-15T12:00:00Z')
    }).not.toThrow()
  })

  it('counts only known estimates and keeps the hours an unconfirmed reserve until answered', () => {
    const data = demoP90()
    const sp = proposeStrategy(data, 6)
    const r = reviewPlan(data, sp, { hoursOk: false, kept: [] })
    expect(r.loads).toHaveLength(3)
    for (const l of r.loads) expect(l.capacity).toBe(Math.round(6 * 60 * 4.3))
    expect(categoriesOf(r).some((c) => c.id === 'horas' && c.severity === 'informativa')).toBe(true)
    expect(categoriesOf(reviewPlan(data, sp, { hoursOk: true, kept: [] })).some((c) => c.id === 'horas')).toBe(false)
  })

  it('keeps a dependency outside the sprint as an accepted reserve only when the person chooses so', () => {
    const data = demoP90()
    const sp = proposeStrategy(data, 6)
    const r = reviewPlan(data, sp, { hoursOk: true, kept: [] })
    if (!r.outside.length) return
    const key = r.outside[0].key
    const kept = reviewPlan(data, sp, { hoursOk: true, kept: [key] })
    expect(kept.outside.find((o) => o.key === key)?.kept).toBe(true)
    expect(kept.outside).toHaveLength(r.outside.length)
  })
})

describe('P90-1B · demonstration: the simulated proposal over the invented projects', () => {
  const data = demoP90()
  const sp = proposeStrategy(data, 6)
  const index = indexTasks(data)

  it('proposes three pillars and only open tasks, every one marked as a simulated suggestion', () => {
    expect(sp.status).toBe('borrador')
    expect(sp.pillars.map((p) => p.name)).toEqual(['Abrir el huerto con los vecinos', 'Probar el curso de cerámica', 'Contarlo cada mes en el boletín'])
    expect(sp.northStarFrom).toBe('ia')
    expect(sp.pillars.every((p) => p.from === 'ia')).toBe(true)
    expect(sp.actions.length).toBeGreaterThan(0)
    for (const a of sp.actions) {
      const t = index.get(a.taskId)
      expect(t, a.taskId).toBeDefined()
      expect(isClosed(data, t!)).toBe(false)
      expect(a.from).toBe('ia')
    }
    expect(new Set(sp.actions.map((a) => a.taskId)).size).toBe(sp.actions.length)
    expect(suggestNorthStars(data)).toHaveLength(3)
  })

  it('never plans an action before a planned task it waits for', () => {
    const order = MONTHS.map((m) => m.key)
    const monthOfTask = new Map(sp.actions.map((a) => [a.taskId, order.indexOf(a.month)]))
    for (const a of sp.actions) {
      const b = blockersOf(data, index.get(a.taskId)!, index)
      for (const w of b.waiting) if (monthOfTask.has(w.id)) expect(monthOfTask.get(w.id)!).toBeLessThanOrEqual(order.indexOf(a.month))
    }
  })

  it('the approval is the person’s act: everything becomes theirs, nothing else changes', () => {
    const ok = approve(sp, '2026-12-15T12:00:00Z')
    expect(ok.status).toBe('aprobado')
    expect(ok.approvedAt).toBe('2026-12-15T12:00:00Z')
    expect([ok.northStarFrom, ...ok.pillars.map((p) => p.from), ...ok.actions.map((a) => a.from)].every((f) => f === 'tuya')).toBe(true)
    expect(ok.actions.map((a) => [a.taskId, a.month])).toEqual(sp.actions.map((a) => [a.taskId, a.month]))
  })

  it('«Continúa aquí» picks one planned action of the current month by an explicit rule', () => {
    const ok = approve(sp, '2026-12-15T12:00:00Z')
    const f = focusNow(data, ok, '2026-12-15')
    expect(f.month).toBe('dic')
    expect(f.rule).toMatch(/orden del plan/)
    if (f.item) expect(ok.actions.some((a) => a.taskId === f.item!.task.id && a.month === 'dic')).toBe(true)
    const before = focusNow(data, ok, '2026-11-20')
    expect(['preparar', 'empieza', 'nada']).toContain(before.kind)
    expect(focusNow(data, ok, '2027-03-02').kind).toBe('nada')
  })
})

describe('P90-1B · the sprint inside ELYUM is read-only and invents nothing', () => {
  const cycle = { start: '2026-10-26', end: '2027-01-23' }
  const html = (n: number) => renderToStaticMarkup(createElement(SprintLectura, { n, cycle, today: '2026-12-15' }))

  it('shows every scene with «Por definir» and no field, button or simulated suggestion', () => {
    for (const n of [0, 1, 2, 3, 4, 5]) {
      const h = html(n)
      expect(h, `escena ${n}`).not.toMatch(/<(input|textarea|select|button|form)\b/)
      expect(h).not.toMatch(/Sugerencia simulada|Simulación · Grok|Aprobación simulada|Abrir el huerto|Huerto comunitario/)
      if (n > 0) expect(h).toContain('Por definir')
    }
    expect(html(0)).toContain('Todavía no hay ningún sprint: ni borrador ni aprobado')
    expect(html(3)).toContain('Ningún proyecto está relacionado con un pilar')
    expect(html(4)).toContain('Acciones asignadas: ninguna.')
  })

  it('keeps the proposed period apart from the stored cycle, and says there is nothing to approve', () => {
    const h = html(5)
    expect(h).toContain('No hay nada que aprobar: no existe ningún sprint.')
    expect(h).toContain('sigue siendo una propuesta')
    expect(h).toContain('es otro y sigue igual')
  })
})

/*
 * Regressions for the independent audit of 5d3b4af (F10-01, F10-02 and the record/action count), on
 * SYNTHETIC tasks added to the invented demonstration projects. The engine (derive, ops) is the real one.
 */
describe('P90-1B · audit 5d3b4af: alternatives, real causes and counts', () => {
  const base = demoP90()
  const index = indexTasks(base)
  // A template: an open task that can be done now, with no dependency or requirement.
  const template = base.tasks.find((t) => !t.dependsOn.length && !t.requirements?.length && stageOf(base, t, index) === 'lista')!
  const mk = (id: string, title: string, extra: Partial<Task> = {}): Task => ({ ...template, id, sourceId: undefined, title, dependsOn: [], requirements: [], ...extra })
  const req = (id: string, literal: string, mode: Requirement['mode'], options: Requirement['options']): Requirement => ({ id, literal, kind: mode === 'alguna' ? 'alternativa' : 'mixto', mode, options })
  const withTasks = (...ts: Task[]): ProjectsData => ({ ...base, tasks: [...base.tasks, ...ts] })
  const sprintOf = (...plan: [string, 'dic' | 'ene' | 'feb'][]): Sprint => ({
    status: 'borrador',
    northStar: 'Prueba',
    northStarFrom: 'tuya',
    pillars: [{ id: 'p1', name: 'Pilar', from: 'tuya', results: { dic: 'R1', ene: 'R2', feb: 'R3' } }],
    actions: plan.map(([taskId, month]) => ({ id: `p1-${taskId}`, pillarId: 'p1', taskId, month, from: 'tuya' })),
    hoursPerWeek: 6,
  })
  const ctx = () => ({ now: '2026-12-15T10:00:00-06:00', random: () => 'syn' })

  // B needs «A o Permiso municipal»; A is outside the sprint. C needs D, a real mandatory dependency.
  const A = mk('syn:A', 'Comprar sustrato')
  const B = mk('syn:B', 'Plantar bancales', { requirements: [req('r1', 'A o Permiso municipal', 'alguna', [{ kind: 'tarea', taskId: 'syn:A' }, { kind: 'condicion', literal: 'Permiso municipal', state: 'por-verificar' }])] })
  const D = mk('syn:D', 'Instalar la toma de agua')
  const C = mk('syn:C', 'Regar por turnos', { dependsOn: ['syn:D'] })
  const data = withTasks(A, B, C, D)
  const sp = sprintOf(['syn:B', 'dic'], ['syn:C', 'dic'])

  it('F10-01 · keeps the whole group of an alternative: the task and the condition, each with its state', () => {
    const r = reviewPlan(data, sp, { hoursOk: true, kept: [] })
    const alt = r.outside.filter((o) => o.forTask.id === 'syn:B')
    expect(alt).toHaveLength(1)
    expect(alt[0].mode).toBe('alguna')
    expect(alt[0].literal).toBe('A o Permiso municipal')
    expect(alt[0].requirementId).toBe('r1')
    expect(alt[0].options.map((o) => (o.kind === 'tarea' ? [o.kind, o.task.id, o.state, o.inPlan] : o.kind === 'condicion' ? [o.kind, o.literal, o.state, o.index] : [o.kind]))).toEqual([
      ['tarea', 'syn:A', 'pendiente', false],
      ['condicion', 'Permiso municipal', 'por-verificar', 1],
    ])
  })

  it('F10-01 · A is one way out, never an indispensable task; D is', () => {
    const r = reviewPlan(data, sp, { hoursOk: true, kept: [] })
    const cats = categoriesOf(r)
    const must = r.outside.filter((o) => o.mode === 'todas')
    expect(must.map((o) => [o.forTask.id, o.tasks.map((t) => t.id)])).toEqual([['syn:C', ['syn:D']]])
    expect(must.some((o) => o.tasks.some((t) => t.id === 'syn:A'))).toBe(false)
    expect(cats.find((c) => c.id === 'fuera')).toMatchObject({ count: 1, actions: 1, severity: 'corregir' })
    expect(cats.find((c) => c.id === 'alternativas')).toMatchObject({ count: 1, actions: 1, severity: 'decision' })
    const text = monthOrientation(r, 'dic', 1)
    expect(text).toContain('Una acción espera una tarea indispensable')
    expect(text).toContain('Una acción tiene alternativas fuera del sprint: basta con una.')
  })

  it('F10-01 · confirming only «Permiso municipal» frees B without finishing A', () => {
    expect(stageOf(data, B)).toBe('bloqueada')
    const after = setCondition(data, 'syn:B', 'r1', 1, 'cumplida', ctx())
    const ix = indexTasks(after)
    expect(stageOf(after, ix.get('syn:B')!, ix)).toBe('lista')
    expect(isClosed(after, ix.get('syn:A')!)).toBe(false)
    const r = reviewPlan(after, sp, { hoursOk: true, kept: [] })
    expect(r.outside.some((o) => o.forTask.id === 'syn:B')).toBe(false)
    expect(categoriesOf(r).some((c) => c.id === 'alternativas')).toBe(false)
    // The mandatory dependency is untouched: C still needs D.
    expect(r.outside.map((o) => [o.mode, o.forTask.id])).toEqual([['todas', 'syn:C']])
  })

  it('F10-01 · a way marked as not met leaves the other way as the only one, now indispensable', () => {
    const noPermit = setCondition(data, 'syn:B', 'r1', 1, 'no-cumplida', ctx())
    const r = reviewPlan(noPermit, sp, { hoursOk: true, kept: [] })
    const b = r.outside.filter((o) => o.forTask.id === 'syn:B')
    expect(b.map((o) => [o.mode, o.tasks.map((t) => t.id)])).toEqual([['todas', ['syn:A']]])
    // A way already in the sprint covers the alternative.
    const withA = reviewPlan(data, sprintOf(['syn:B', 'dic'], ['syn:A', 'dic']), { hoursOk: true, kept: [] })
    expect(withA.outside.some((o) => o.forTask.id === 'syn:B')).toBe(false)
  })

  it('counts dependency records and distinct actions apart (the audited data: 5 records, 4 actions)', () => {
    const demo = demoP90()
    const r = reviewPlan(demo, proposeStrategy(demo, 6), { hoursOk: true, kept: [] })
    const must = r.outside.filter((o) => o.mode === 'todas')
    expect(must.map((o) => `${o.forTask.sourceId}<${o.tasks[0].sourceId}`)).toEqual(['A-24<A-20', 'A-24<A-23', 'B-04<B-03', 'B-18<B-13', 'B-14<B-13'])
    expect(must).toHaveLength(5)
    expect(affectedActions(must)).toBe(4)
    expect(categoriesOf(r).find((c) => c.id === 'fuera')).toMatchObject({ count: 5, actions: 4 })
    expect(recordsText(5, 4)).toBe('5 dependencias · 4 acciones')
    expect(recordsText(1, 1, 'requisito')).toBe('1 requisito · 1 acción')
    // The month says distinct actions, never records.
    const dic = monthOrientation(r, 'dic', 3)
    const n = affectedActions(must.filter((o) => o.month === 'dic'))
    if (n) expect(dic).toContain(n === 1 ? 'Una acción espera' : `${n} acciones esperan`)
  })

  it('the audited path: including A-20 shows «A-19 o Material disponible» whole, as an alternative', () => {
    const demo = demoP90()
    const p = proposeStrategy(demo, 6)
    const a24 = p.actions.find((a) => a.taskId === 'src:A-24')!
    const withA20: Sprint = { ...p, actions: [...p.actions, { id: `${a24.pillarId}-src:A-20`, pillarId: a24.pillarId, taskId: 'src:A-20', month: a24.month, from: 'tuya' }] }
    const r = reviewPlan(demo, withA20, { hoursOk: true, kept: [] })
    const a20 = r.outside.filter((o) => o.forTask.id === 'src:A-20')
    expect(a20).toHaveLength(1)
    expect(a20[0].mode).toBe('alguna')
    expect(a20[0].options.map((o) => (o.kind === 'tarea' ? o.task.sourceId : o.kind === 'condicion' ? o.literal : o.id))).toEqual(['A-19', 'Material disponible'])
    expect(categoriesOf(r).find((c) => c.id === 'fuera')).toMatchObject({ count: 4, actions: 4 })
    expect(categoriesOf(r).find((c) => c.id === 'alternativas')).toMatchObject({ count: 1, actions: 1 })
    const confirmed = setCondition(demo, 'src:A-20', a20[0].requirementId!, (a20[0].options[1] as { index: number }).index, 'cumplida', ctx())
    expect(reviewPlan(confirmed, withA20, { hoursOk: true, kept: [] }).outside.some((o) => o.forTask.id === 'src:A-20')).toBe(false)
  })

  describe('F10-02 · «Continúa aquí» says the real cause of a block', () => {
    const today = '2026-12-15'
    const focusFor = (d: ProjectsData, taskId: string) => focusNow(d, approve(sprintOf([taskId, 'dic']), '2026-12-01T00:00:00Z'), today)
    const said = (f: ReturnType<typeof focusFor>) => f.rule

    it('a condition marked as not met, with no dependency: not «otras tareas»', () => {
      const t = mk('syn:E', 'Abrir la caseta', { requirements: [req('r1', 'Llave entregada', 'todas', [{ kind: 'condicion', literal: 'Llave entregada', state: 'no-cumplida' }])] })
      const f = focusFor(withTasks(t), 'syn:E')
      expect(f.kind).toBe('esperar')
      expect(f.block).toBe('condiciones')
      expect(said(f)).not.toMatch(/otras tareas|espera a/)
      expect(said(f)).toContain('condición')
    })

    it('a mixed case (a task and a condition not met): neutral, never «otras tareas»', () => {
      const t = mk('syn:F', 'Pintar la caseta', { dependsOn: ['syn:D'], requirements: [req('r1', 'Pintura donada', 'todas', [{ kind: 'condicion', literal: 'Pintura donada', state: 'no-cumplida' }])] })
      const f = focusFor(withTasks(D, t), 'syn:F')
      expect(f.kind).toBe('esperar')
      expect(f.block).toBe('varias')
      expect(said(f)).not.toMatch(/otras tareas/)
    })

    it('an alternative a condition can satisfy is not «otras tareas» either', () => {
      const f = focusFor(data, 'syn:B')
      expect(f.kind).toBe('esperar')
      expect(f.block).toBe('varias')
      expect(said(f)).not.toMatch(/otras tareas/)
    })

    it('a real dependency says so', () => {
      const f = focusFor(data, 'syn:C')
      expect(f.kind).toBe('esperar')
      expect(f.block).toBe('tareas')
      expect(said(f)).toContain('espera a otras tareas')
    })

    it('never presents a blocked action as one to do now', () => {
      for (const id of ['syn:B', 'syn:C']) expect(focusFor(data, id).kind).not.toBe('hacer')
      const ready = focusFor(setCondition(data, 'syn:B', 'r1', 1, 'cumplida', ctx()), 'syn:B')
      expect(ready.kind).toBe('hacer')
      expect(ready.block).toBeUndefined()
      // Across the demonstration's whole plan and its three months, «hacer» is only ever a ready action.
      const demo = demoP90()
      const ok = approve(proposeStrategy(demo, 6), '2026-12-01T00:00:00Z')
      for (const day of ['2026-12-15', '2027-01-15', '2027-02-15']) {
        const f = focusNow(demo, ok, day)
        if (f.kind === 'hacer') expect(f.item!.stage).toBe('lista')
        if (f.kind === 'esperar') expect(f.block).toBeDefined()
      }
    })
  })
})

describe('P90-1B · demonstration: availability is asked before any distribution', () => {
  it('the direction (north star and pillars) carries no action and no assumed hours', () => {
    const d = proposeDirection(demoP90())
    expect(d.pillars).toHaveLength(3)
    expect(d.actions).toEqual([])
    expect(d.hoursPerWeek).toBe(0)
    expect(d.northStarFrom).toBe('ia')
  })
})
