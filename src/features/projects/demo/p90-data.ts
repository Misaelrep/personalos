import type { ProjectsData } from '../domain/types'
import { currentValues } from '../import/plan'
import DEMO from './demo-sintetica.json'

/**
 * P90-1 · The E1 demonstration data (six INVENTED projects) plus what the map needs to show
 * something: invented areas, expected results and a few deliverables on the first three projects.
 * The other three keep none, so the demonstration also shows «Por definir». Each task also gets the
 * snapshot an import records (P90-F02: provenance by field), and one criterion is then changed, as if
 * edited later, so the ficha shows «Cambiado en ELYUM» next to the original. Pure: returns a copy, the
 * imported JSON is never changed.
 */

const HUERTO = 'new:c4e0055b-ba08-460b-b3b4-8d46f427e878'
const TALLER = 'new:21fdf380-f7df-45f5-bd48-7875135868ed'
const BOLETIN = 'new:51c72b04-cffc-417a-9fe2-a54521f5326e'

/** Expected results by project. The bulletin has areas but no results, on purpose. */
const RESULTS: Record<string, string[]> = {
  [HUERTO]: ['Parcelas preparadas y asignadas a los vecinos', 'Turnos de riego publicados antes de primavera'],
  [TALLER]: ['Un curso piloto impartido a un grupo pequeño', 'Lista de materiales cerrada y con precio'],
}

/** Area by ID range («A-01»…«A-10»). IDs outside every range keep no area. */
const AREAS: [prefix: string, from: number, to: number, area: string][] = [
  ['A', 1, 10, 'Preparar el terreno'],
  ['A', 11, 20, 'Difundir y convocar'],
  ['B', 1, 12, 'Programa del curso'],
  ['B', 13, 22, 'Materiales'],
  ['B', 23, 32, 'Inscripciones'],
  ['C', 1, 9, 'Contenido'],
  ['C', 10, 18, 'Suscripciones'],
]

const DELIVERABLES: Record<string, string> = {
  'A-01': 'Lista de herramientas con su estado',
  'A-03': 'Proveedor elegido y anotado',
  'B-01': 'Horario de las sesiones publicado',
  'C-02': 'Borrador del primer número',
}

export function demoP90(): ProjectsData {
  const data = structuredClone(DEMO) as unknown as ProjectsData
  for (const p of data.projects) if (RESULTS[p.id]) p.expectedResults = [...RESULTS[p.id]]
  for (const t of data.tasks) {
    const m = /^([A-Z])-(\d+)$/.exec(t.sourceId ?? '')
    if (!m || ![HUERTO, TALLER, BOLETIN].includes(t.projectId)) continue
    const area = AREAS.find(([p, from, to]) => p === m[1] && +m[2] >= from && +m[2] <= to)
    if (area) t.area = area[3]
    if (DELIVERABLES[t.sourceId!]) t.deliverable = DELIVERABLES[t.sourceId!]
  }
  // What an import records, so each field's provenance can be shown.
  for (const t of data.tasks) if (t.origin) t.origin.snapshot = JSON.parse(JSON.stringify(currentValues(t))) as Record<string, unknown>
  // Changed after the «import»: the ficha shows the current value and the original apart.
  const changed = data.tasks.find((t) => t.sourceId === 'A-03' && t.projectId === HUERTO)
  if (changed) changed.acceptance = ['Proveedor elegido con dos presupuestos comparados']
  return data
}
