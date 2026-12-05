import { describe, expect, it } from 'vitest'
import type { ProjectsData, Requirement } from './domain/types'
import { demoP90 } from './demo/p90-data'
import DEMO from './demo/demo-sintetica.json'
import { SYNTHETIC_DOSSIER, SYNTHETIC_DOSSIER_NAME } from './import/fixtures'
import { applyImport, planImport, type ImportDecisions } from './import/plan'
import { readDossierFile } from './import/readers'
import { emptyProjectsData } from './store/session'
import { explain } from './ui/attention'
import { daysBetween, PERIOD, periodState, projectMapOf, taskReadingOf } from './ui/orientacion'
import { parseRoute } from './ui/ProjectsApp'

/* P90-1 · Orientation layer, read-only, on SYNTHETIC data only (import/fixtures.ts and the demo). */

const enc = (s: string) => new TextEncoder().encode(s)
let seq = 0
const ctx = () => ({ now: `2026-12-05T10:00:${String(seq % 60).padStart(2, '0')}-06:00`, random: () => `p90-${++seq}` })
const CREATE: ImportDecisions = { target: { create: { name: 'Huerto de prueba' } }, statusClasses: { Pendiente: 'pendiente', 'No iniciado': 'pendiente' } }
const id = (s: string) => `src:${s}`
const refs = (ts: { sourceId?: string }[]) => ts.map((t) => t.sourceId)

async function imported(): Promise<ProjectsData> {
  const r = await readDossierFile({ name: SYNTHETIC_DOSSIER_NAME, bytes: enc(SYNTHETIC_DOSSIER) })
  if (!r.ok) throw new Error(r.error)
  const plan = planImport(emptyProjectsData(), r.bundle, CREATE, ctx())
  return applyImport(emptyProjectsData(), plan, CREATE, ctx())
}
const withRequirements = (d: ProjectsData, s: string, requirements: Requirement[]): ProjectsData => ({
  ...d,
  tasks: d.tasks.map((t) => (t.id === id(s) ? { ...t, requirements } : t)),
})
const onTasks = (...xs: string[]) => xs.map((x) => ({ kind: 'tarea' as const, taskId: id(x) }))

describe('P90-1 · periodo del plan (1 dic 2026 – 28 feb 2027)', () => {
  it('is 90 days long, in three months', () => {
    expect(daysBetween(PERIOD.start, PERIOD.end) + 1).toBe(90)
    expect(periodState('2026-12-05').total).toBe(90)
  })

  it('represents the elapsed period from the real date', () => {
    expect(periodState('2026-12-01')).toMatchObject({ phase: 'en-curso', day: 1, daysLeft: 90 })
    expect(periodState('2026-12-05')).toMatchObject({ phase: 'en-curso', day: 5, daysLeft: 86 })
    expect(periodState('2026-12-05').months.map((m) => m.state)).toEqual(['actual', 'futuro', 'futuro'])
    expect(periodState('2027-01-15')).toMatchObject({ phase: 'en-curso', day: 46 })
    expect(periodState('2027-01-15').months.map((m) => m.state)).toEqual(['pasado', 'actual', 'futuro'])
    expect(periodState('2027-02-28')).toMatchObject({ phase: 'en-curso', day: 90, daysLeft: 1 })
  })

  it('says when it has not started or is over', () => {
    expect(periodState('2026-11-19')).toMatchObject({ phase: 'antes', daysLeft: 12 })
    expect(periodState('2026-11-19').day).toBeUndefined()
    expect(periodState('2027-03-01')).toMatchObject({ phase: 'terminado', daysLeft: 0 })
    expect(periodState('2027-03-01').months.every((m) => m.state === 'pasado')).toBe(true)
  })

  it('crosses the year without an off-by-one', () => {
    expect(periodState('2026-12-31').day).toBe(31)
    expect(periodState('2027-01-01').day).toBe(32)
    expect(periodState('2027-02-01').day).toBe(63)
  })
})

describe('P90-1 · mapa del proyecto', () => {
  it('keeps every task, its ID and its area exactly as the dossier gives them', async () => {
    const data = await imported()
    const m = projectMapOf(data, data.projects[0].id)!
    expect(m.areas.map((a) => [a.name, refs(a.tasks)])).toEqual([
      ['Riego', ['HUE-01', 'HUE-02']],
      ['Siembra', ['HUE-03', 'HUE-04']],
      ['Registro', ['HUE-05', 'HUE-06']],
    ])
    expect(m.withoutArea).toEqual([])
    const all = [...m.areas.flatMap((a) => a.tasks), ...m.withoutArea]
    expect(all.length).toBe(data.tasks.length)
    // The same objects as stored: nothing copied or rewritten.
    for (const t of all) expect(data.tasks).toContain(t)
  })

  it('counts by stage with the engine, and leaves results unlinked', async () => {
    const data = await imported()
    const m = projectMapOf(data, data.projects[0].id)!
    const riego = m.areas[0]
    expect(riego.open + riego.closed).toBe(riego.tasks.length)
    expect(riego.byStage).toEqual({ 'por-verificar': 1, bloqueada: 1 })
    expect(Object.keys(m)).not.toContain('links')
  })

  it('says «por definir» when the data has no objective, results or areas', () => {
    const data = DEMO as unknown as ProjectsData
    const web = data.projects.find((p) => p.name === 'Web de la tienda')!
    const m = projectMapOf(data, web.id)!
    expect(m.objective).toBeUndefined()
    expect(m.results).toEqual([])
    expect(m.hasAreas).toBe(false)
    expect(m.withoutArea.length).toBe(data.tasks.filter((t) => t.projectId === web.id).length)
  })

  it('an unknown project gives nothing, not an empty map', async () => {
    expect(projectMapOf(await imported(), 'no-existe')).toBeUndefined()
  })
})

describe('P90-1 · ficha de lectura', () => {
  it('uses the engine’s causes unchanged', async () => {
    const data = await imported()
    for (const t of data.tasks) {
      const r = taskReadingOf(data, t.id)!
      const ex = explain(data, t)
      expect(r.stage).toBe(ex.stage)
      expect(r.causes).toEqual(ex.causes)
      expect(r.waiters).toEqual(ex.waiters)
    }
  })

  it('keeps required tasks and alternatives apart, and lists both as «waits for»', async () => {
    let data = await imported()
    data = withRequirements(data, 'HUE-05', [
      { id: 'r1', literal: 'HUE-01', kind: 'tarea', mode: 'todas', options: onTasks('HUE-01') },
      { id: 'r2', literal: 'HUE-02 o HUE-03', kind: 'alternativa', mode: 'alguna', options: onTasks('HUE-02', 'HUE-03') },
    ])
    const r = taskReadingOf(data, id('HUE-05'))!
    const espera = r.causes.find((c) => c.kind === 'espera')!
    expect(espera.kind === 'espera' && refs(espera.tasks)).toEqual(['HUE-01'])
    expect(espera.kind === 'espera' && espera.groups.map((g) => g.map((w) => (w.kind === 'tarea' ? w.task.sourceId : w.kind)))).toEqual([['HUE-02', 'HUE-03']])
    expect(refs(r.waitsFor)).toEqual(['HUE-01', 'HUE-02', 'HUE-03'])
  })

  it('an alternative between a task and a condition keeps the condition as a way out', async () => {
    const data = await imported()
    const r = taskReadingOf(data, id('HUE-03'))!
    const espera = r.causes.find((c) => c.kind === 'espera')!
    expect(espera.kind === 'espera' && espera.tasks).toEqual([])
    expect(espera.kind === 'espera' && espera.groups[0].map((w) => w.kind)).toEqual(['tarea', 'condicion'])
    expect(refs(r.waitsFor)).toEqual(['HUE-02'])
  })
})

describe('P90-1 · solo lectura', () => {
  it('reading the map and every ficha changes nothing in the data', async () => {
    const data = await imported()
    const before = JSON.stringify(data)
    for (const p of data.projects) projectMapOf(data, p.id)
    for (const t of data.tasks) taskReadingOf(data, t.id)
    expect(JSON.stringify(data)).toBe(before)
  })

  it('the demonstration data is a copy: the E1 demonstration file is not changed', () => {
    const before = JSON.stringify(DEMO)
    const d = demoP90()
    expect(JSON.stringify(DEMO)).toBe(before)
    expect(d.tasks.length).toBe((DEMO as unknown as ProjectsData).tasks.length)
    expect(d.tasks.map((t) => [t.id, t.title, t.status, t.sourceId])).toEqual((DEMO as unknown as ProjectsData).tasks.map((t) => [t.id, t.title, t.status, t.sourceId]))
    // Three projects with areas, three without, so the demonstration also shows «por definir».
    expect(d.projects.map((p) => projectMapOf(d, p.id)!.hasAreas)).toEqual([true, true, true, false, false, false])
  })

  it('the new screens have their own routes; the old ones are unchanged', () => {
    expect(parseRoute('#/mapa/p%201')).toEqual({ kind: 'mapa', id: 'p 1' })
    expect(parseRoute('#/ficha/src%3AHUE-01')).toEqual({ kind: 'ficha', id: 'src:HUE-01' })
    expect(parseRoute('#/tarea/src%3AHUE-01')).toEqual({ kind: 'tarea', id: 'src:HUE-01' })
    expect(parseRoute('#/proyecto/x')).toEqual({ kind: 'proyecto', id: 'x' })
    expect(parseRoute('#/mapa')).toEqual({ kind: 'inicio' })
  })
})
