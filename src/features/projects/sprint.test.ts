import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { indexTasks, isClosed } from './domain/derive'
import { blockersOf } from './domain/derive'
import { demoP90 } from './demo/p90-data'
import { candidatesFor, grokReview, proposeStrategy, suggestNorthStars } from './demo/sprint/ia'
import { SprintLectura } from './ui/sprint/Lectura'
import { MONTHS, approve, categoriesOf, checkPlan, focusNow, monthOf, planned, reviewPlan } from './ui/sprint/modelo'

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
