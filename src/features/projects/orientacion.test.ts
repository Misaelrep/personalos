import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createProject } from './domain/operations'
import { createTask, setCondition, setStatus } from './domain/ops'
import type { ProjectsData, Requirement } from './domain/types'
import { demoP90 } from './demo/p90-data'
import DEMO from './demo/demo-sintetica.json'
import { SYNTHETIC_DOSSIER, SYNTHETIC_DOSSIER_NAME } from './import/fixtures'
import { applyImport, planImport, type ImportDecisions } from './import/plan'
import { readDossierFile } from './import/readers'
import { emptyProjectsData } from './store/session'
import { explain } from './ui/attention'
import { MapView } from './ui/MapView'
import { daysBetween, fieldProvenance, objectiveProvenance, PERIOD, periodState, projectMapOf, taskReadingOf } from './ui/orientacion'
import { PeriodCard } from './ui/OrientationParts'
import { ReadingView } from './ui/ReadingView'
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

  it('keeps required tasks and alternatives apart (P90-F01)', async () => {
    let data = await imported()
    data = withRequirements(data, 'HUE-05', [
      { id: 'r1', literal: 'HUE-01', kind: 'tarea', mode: 'todas', options: onTasks('HUE-01') },
      { id: 'r2', literal: 'HUE-02 o HUE-03', kind: 'alternativa', mode: 'alguna', options: onTasks('HUE-02', 'HUE-03') },
    ])
    const r = taskReadingOf(data, id('HUE-05'))!
    const espera = r.causes.find((c) => c.kind === 'espera')!
    expect(espera.kind === 'espera' && refs(espera.tasks)).toEqual(['HUE-01'])
    expect(espera.kind === 'espera' && espera.groups.map((g) => g.map((w) => (w.kind === 'tarea' ? w.task.sourceId : w.kind)))).toEqual([['HUE-02', 'HUE-03']])
    expect(refs(r.mustWait)).toEqual(['HUE-01'])
    expect(r.alternatives.map((g) => g.map((w) => (w.kind === 'tarea' ? w.task.sourceId : w.kind)))).toEqual([['HUE-02', 'HUE-03']])
  })

  it('an alternative between a task and a condition keeps the condition as a way out', async () => {
    const data = await imported()
    const r = taskReadingOf(data, id('HUE-03'))!
    const espera = r.causes.find((c) => c.kind === 'espera')!
    expect(espera.kind === 'espera' && espera.tasks).toEqual([])
    expect(espera.kind === 'espera' && espera.groups[0].map((w) => w.kind)).toEqual(['tarea', 'condicion'])
    expect(r.mustWait).toEqual([])
    expect(r.alternatives.map((g) => g.map((w) => w.kind))).toEqual([['tarea', 'condicion']])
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

/* ── Cierre de la auditoría de Codex sobre 534e190 ─────────────────────────── */

const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)
const reading = (data: ProjectsData, taskId: string) => render(createElement(ReadingView, { data, taskId }))
const onCondition = (literal: string) => ({ kind: 'condicion' as const, literal, state: 'por-verificar' as const })
/** «HUE-01 o confirmar Permiso» on HUE-02, the only requirement it has. */
const aOrPermiso = async (): Promise<ProjectsData> => {
  const data = withRequirements(await imported(), 'HUE-02', [{ id: 'r1', literal: 'HUE-01 o Permiso', kind: 'alternativa', mode: 'alguna', options: [...onTasks('HUE-01'), onCondition('Permiso')] }])
  return { ...data, tasks: data.tasks.map((t) => (t.id === id('HUE-02') ? { ...t, dependsOn: [] } : t)) }
}

describe('P90-F01 · una alternativa no se presenta como dependencia obligatoria', () => {
  it('«A o Permiso»: no link says «de la que depende»; both ways are listed as alternatives', async () => {
    const data = await aOrPermiso()
    const r = taskReadingOf(data, id('HUE-02'))!
    expect(r.stage).toBe('bloqueada')
    expect(r.mustWait).toEqual([])
    expect(r.alternatives.map((g) => g.map((w) => w.kind))).toEqual([['tarea', 'condicion']])
    const html = reading(data, id('HUE-02'))
    expect(html).not.toMatch(/de la que depende|de las que depende/)
    expect(html).toContain('data-testid="reading-alternatives"')
    expect(html).toContain('basta con una')
    // A can still be consulted, as one way out among others.
    expect(html).toMatch(/data-testid="reading-way" data-kind="tarea"><a href="#\/ficha\/src%3AHUE-01"/)
    expect(html).toMatch(/data-testid="reading-way" data-kind="condicion"><span>Confirmar «(<[^>]+>)*Permiso/)
    // The action goes to the task's own screen to decide, not to A.
    expect(html).toMatch(/href="#\/tarea\/src%3AHUE-02"[^>]*data-testid="reading-action"/)
  })

  it('a required task keeps its link, and alternatives next to it stay alternatives', async () => {
    let data = await imported()
    data = withRequirements(data, 'HUE-05', [
      { id: 'r1', literal: 'HUE-01', kind: 'tarea', mode: 'todas', options: onTasks('HUE-01') },
      { id: 'r2', literal: 'HUE-02 o HUE-03', kind: 'alternativa', mode: 'alguna', options: onTasks('HUE-02', 'HUE-03') },
    ])
    data = { ...data, tasks: data.tasks.map((t) => (t.id === id('HUE-05') ? { ...t, dependsOn: [] } : t)) }
    const html = reading(data, id('HUE-05'))
    expect(html).toMatch(/href="#\/ficha\/src%3AHUE-01"[^>]*data-testid="reading-action"[^>]*>Ver la tarea de la que depende/)
    expect(html).toContain('data-testid="reading-alternatives"')
    expect((html.match(/data-testid="reading-way"/g) ?? []).length).toBe(2)
  })

  it('confirming only Permiso makes the task ready with A still pending (engine unchanged)', async () => {
    let data = await aOrPermiso()
    data = setCondition(data, id('HUE-02'), 'r1', 1, 'cumplida', { now: '2026-12-05T10:00:00-06:00' })
    expect(taskReadingOf(data, id('HUE-01'))!.stage).not.toBe('lista')
    expect(taskReadingOf(data, id('HUE-02'))!.stage).toBe('lista')
  })
})

describe('P90-F02 · procedencia por campo: original y actual', () => {
  const NOW = { now: '2026-12-05T10:00:00-06:00', random: () => `f02-${++seq}` }

  it('1 · a project created in ELYUM never shows its objective as «Del dossier»', () => {
    const { data, project } = createProject(emptyProjectsData(), { name: 'Cocina', objective: 'Ordenar la despensa' }, NOW)
    expect(objectiveProvenance(project)).toBe('elyum')
    expect(projectMapOf(data, project.id)!.objectiveOrigin).toBe('elyum')
    const html = render(createElement(MapView, { data, projectId: project.id }))
    expect(html).toMatch(/data-testid="map-objective".*data-origin="elyum"/)
    expect(html).not.toMatch(/data-testid="map-objective"[^]*?Del dossier[^]*?data-testid="map-results"/)
  })

  it('1b · an imported project’s objective is «Del dossier»; results are never claimed', async () => {
    const data = await imported()
    const p = data.projects[0]
    expect(objectiveProvenance(p)).toBe(p.origin ? 'dossier' : 'sin-confirmar')
    expect(projectMapOf(data, p.id)!.resultsOrigin).toBe('sin-confirmar')
  })

  it('2 · an acceptance criterion written in ELYUM is «Escrito en ELYUM», not «Del dossier»', () => {
    const made = createProject(emptyProjectsData(), { name: 'Cocina' }, NOW)
    const { data, task } = createTask(made.data, { projectId: made.project.id, title: 'Vaciar estantes', status: 'Pendiente', acceptance: ['Estantes limpios'] }, NOW)
    expect(fieldProvenance(task, 'acceptance')).toEqual({ origin: 'elyum', knowsOriginal: false })
    const html = reading(data, task.id)
    expect(html).toMatch(/data-testid="reading-acceptance" data-origin="elyum"/)
    expect(html).not.toContain('Del dossier</span><div class="text-[15px] leading-[1.5] text-ink"><ul')
  })

  it('2b · an imported criterion that now says something else is «Cambiado en ELYUM», with the original kept apart', async () => {
    const data0 = await imported()
    const data = { ...data0, tasks: data0.tasks.map((t) => (t.id === id('HUE-01') ? { ...t, acceptance: ['La llave abre, cierra y no gotea'] } : t)) }
    const t = data.tasks.find((x) => x.id === id('HUE-01'))!
    expect(fieldProvenance(t, 'acceptance')).toEqual({ origin: 'cambiado', original: ['La llave abre y cierra'], knowsOriginal: true })
    const html = reading(data, id('HUE-01'))
    expect(html).toMatch(/data-testid="reading-acceptance" data-origin="cambiado"/)
    expect(html).toContain('Original del dossier: «')
    expect(html).toContain('La llave abre y cierra')
  })

  it('3 · imported «Pendiente», later changed: the current status is shown as current, the dossier one as original', async () => {
    let data = await imported()
    const dossier = data.projects[0].dossier
    // The vocabulary grows like it does on a re-import; then the person changes the status.
    data = { ...data, vocabularies: { ...data.vocabularies, [dossier]: { ...data.vocabularies[dossier], status: [...data.vocabularies[dossier].status, { literal: 'En curso', workClass: 'en-curso' }] } } }
    data = setStatus(data, id('HUE-01'), 'En curso', NOW)
    const t = data.tasks.find((x) => x.id === id('HUE-01'))!
    expect(t.status).toBe('En curso')
    expect(fieldProvenance(t, 'status')).toEqual({ origin: 'cambiado', original: 'Pendiente', knowsOriginal: true })
    const html = reading(data, id('HUE-01'))
    expect(html).not.toContain('Estado en el dossier')
    expect(html).toMatch(/data-testid="reading-status-now"><span data-origin="cambiado"[^>]*>Cambiado en ELYUM<\/span><span>«(<span>)?En curso/)
    expect(html).toMatch(/data-testid="reading-status-original">«(<span>)?Pendiente/)
    // An unchanged imported status is «Del dossier», current and original the same.
    expect(fieldProvenance(data.tasks.find((x) => x.id === id('HUE-02'))!, 'status').origin).toBe('dossier')
  })

  it('without a snapshot nothing is claimed: «Origen sin confirmar»', async () => {
    const data = await imported()
    const t = data.tasks[0]
    const bare = { ...t, origin: { ...t.origin!, snapshot: undefined } }
    expect(fieldProvenance(bare, 'status')).toEqual({ origin: 'sin-confirmar', knowsOriginal: false })
  })

  it('reading provenance and rendering every ficha and map change nothing', async () => {
    const data = demoP90()
    const before = JSON.stringify(data)
    for (const p of data.projects) render(createElement(MapView, { data, projectId: p.id }))
    for (const t of data.tasks.slice(0, 60)) reading(data, t.id)
    expect(JSON.stringify(data)).toBe(before)
  })
})

describe('P90-F03 · el periodo es una propuesta, no un sprint en marcha', () => {
  const CYCLE = { start: '2026-10-26', end: '2027-01-23' }
  const card = (today: string) => render(createElement(PeriodCard, { today, cycle: CYCLE }))
  const never = (html: string) => {
    expect(html).toContain('Periodo propuesto')
    expect(html).toContain('No hay ningún sprint aprobado')
    expect(html).not.toMatch(/Plan de 90 días|Día \d+ de 90|sprint en curso|plan activo|Terminado/)
    expect(html).toContain('26 oct 2026')
  }

  it('before it starts', () => {
    const html = card('2026-11-19')
    never(html)
    expect(html).toContain('data-phase="antes"')
    expect(html).toContain('Empezaría dentro de 12 días.')
  })

  it('during the period (4 dic 2026, no sprint approved)', () => {
    const html = card('2026-12-04')
    never(html)
    expect(html).toContain('data-phase="en-curso"')
    expect(html).toContain('Hoy cae en el día 4 de los 90 del periodo; quedan 87 días, contando hoy.')
  })

  it('after it ends', () => {
    const html = card('2027-03-01')
    never(html)
    expect(html).toContain('data-phase="terminado"')
    expect(html).toContain('Las fechas del periodo ya pasaron.')
  })

  it('the stored cycle is only read', async () => {
    const data = await imported()
    const before = JSON.stringify(data.cycle)
    render(createElement(PeriodCard, { today: '2026-12-04', cycle: data.cycle }))
    expect(JSON.stringify(data.cycle)).toBe(before)
  })
})

