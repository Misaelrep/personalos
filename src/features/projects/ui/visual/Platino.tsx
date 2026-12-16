import type { ReactNode } from 'react'
import { MetalLiquido } from '../../../../atmosphere/MetalLiquido'
import '../platino.css'
import { useStill } from './Aparicion'

/**
 * P90-1B · The root of the PROYECTOS visual layer. `platinoClass` goes on the section's outermost element
 * (ELYUM's embedded section, the test page and the P90-1 demonstration), so the letters and surfaces of
 * platino.css apply to PROYECTOS only.
 */
export const platinoClass = 'proyectos-platino'

/** Each screen comes in with a small rise (none with reduced movement). Keyed by the screen it shows. */
export function PlatinoScreen({ screen, children }: { screen: string; children: ReactNode }) {
  return (
    <div key={screen} className="pl-screen" data-screen={screen}>
      {children}
    </div>
  )
}

/**
 * The shared Silver Flow background for the pages that run without ELYUM's atmosphere (the PROYECTOS test
 * page and the demonstration): the same liquid metal, light tone, still with reduced movement.
 */
export function PlatinoFondo() {
  const still = useStill()
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-[#eceef3]" data-testid="fondo">
      <MetalLiquido tone="light" base="#EFF3F9" still={still} />
    </div>
  )
}
