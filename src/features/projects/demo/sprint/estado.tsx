import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Ctx } from '../../domain/ops'
import type { ProjectsData } from '../../domain/types'
import type { Month, Sprint } from '../../ui/sprint/modelo'

/**
 * P90-1B · DEMONSTRATION ONLY. The demonstration's state, in this component's memory: the invented projects,
 * the sprint being designed and the scene draft. No localStorage, sessionStorage, IndexedDB or network:
 * reloading the page starts over (as in the prototype, e8c771b prototipo/store.tsx).
 */

/** The sprint being designed, scene by scene. */
export interface Boceto {
  /** What the person wrote in scene 1, in their own words. */
  intent: string
  /** Which simulated north-star proposal is shown. */
  idea: number
  /** Scene to continue from (1…5), and the furthest one reached. */
  scene: number
  reached: number
  /** The person confirmed their weekly hours (until then, 6 h is an assumption shown as a reserve). */
  hoursOk: boolean
  /** Dependencies outside the sprint the person chose to keep outside (accepted reserves). */
  dismissed: string[]
  /** Month shown on «Mi camino de 90 días». */
  month: Month
  /** The person's own purpose for a pillar (replaces the simulated one). */
  purposes: Record<string, string>
}

export const freshBoceto = (): Boceto => ({ intent: '', idea: 0, scene: 1, reached: 1, hoursOk: false, dismissed: [], month: 'dic', purposes: {} })

export interface DemoState {
  data: ProjectsData
  sprint: Sprint | null
  boceto: Boceto
  /** Last thing done, shown once, on the screen (hash) it leads to. */
  notice?: string
  noticeAt?: string
}

interface Store {
  s: DemoState
  set: (f: (s: DemoState) => DemoState) => void
  ctx: () => Ctx
}

const DemoContext = createContext<Store | null>(null)

export function DemoProvider({ data, children }: { data: ProjectsData; children: ReactNode }) {
  const [s, setS] = useState<DemoState>(() => ({ data, sprint: null, boceto: freshBoceto() }))
  const ctx = (): Ctx => ({ now: new Date().toISOString() }) as Ctx
  return <DemoContext.Provider value={{ s, set: setS, ctx }}>{children}</DemoContext.Provider>
}

export function useDemo(): Store {
  const v = useContext(DemoContext)
  if (!v) throw new Error('useDemo fuera de DemoProvider')
  return v
}
