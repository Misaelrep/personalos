import type { Cycle } from '../../domain/types'
import { PERIOD, localToday, periodState } from '../orientacion'
import { GAP, Sequence, useReveal } from '../visual/Aparicion'
import { OrbNav, PillarNode, StarOrb } from '../visual/Orbe'
import { MONTHS } from './modelo'
import { BackLink, Branches, H1, Kicker, PendingTag, SCENES, SceneKicker, SceneProgress, sceneHref } from './piezas'

/**
 * P90-1B · The 90-day sprint inside ELYUM, READ-ONLY (the design of the approved prototype e8c771b, from
 * orb-experience.md and refinamiento-90.md: entry, Descubrir, Estrella polar, Tres pilares, Mi camino de
 * 90 días, Revisar).
 *
 * ELYUM stores no sprint yet (that is P90-2). So each scene shows its place in the design and says
 * «Por definir» where the data has nothing: no north star, no pillars, no relation between projects and
 * pillars, no results, no actions, no hours. Nothing can be written, saved or approved here; the orbs only
 * lead to the next scene. The proposed period stays apart from the cycle already stored, which is unchanged.
 */

const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })
const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })

/** «Por definir», said as content: a dashed, quiet surface, never mistaken for a decision. */
function Undefined({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <div className="mt-2 rounded-[18px] border border-dashed border-[color-mix(in_srgb,var(--ink-3)_45%,transparent)] px-4 py-3" data-testid={testId} data-origin="por-definir">
      <p className="text-[17px] leading-[1.45] text-ink-2 italic">{children}</p>
    </div>
  )
}

function ReadOnlyNote() {
  return (
    <p className="mt-6 text-[15px] leading-[1.5] text-ink-3" data-testid="sprint-readonly">
      Solo lectura. Aquí no se escribe, no se guarda ni se aprueba nada: no hay ningún sprint en tus datos.
    </p>
  )
}

export function SprintLectura({ n, cycle, today = localToday() }: { n: number; cycle: Cycle; today?: string }) {
  if (n < 1) return <Entrada today={today} />
  const k = Math.min(5, n)
  return (
    <Sequence id={`sprint-lectura:${k}`} length={1}>
      <div data-testid="scene" data-scene={k} data-sprint="solo-lectura">
        <header className="mb-4" data-testid="scene-header">
          <div className="flex items-center justify-between gap-3">
            <BackLink href={k > 1 ? sceneHref(k - 1) : '#/sprint'} label={k > 1 ? `Volver a ${SCENES[k - 2]}` : 'Volver al sprint de 90 días'} testId="scene-back" />
            <a href="#/" className="hit pl-back -mr-2 inline-flex min-h-11 items-center rounded-full px-2 text-[16px] whitespace-nowrap text-ink-3" data-testid="scene-exit">
              Salir
            </a>
          </div>
          <SceneProgress k={k} can={() => true} />
          <SceneKicker k={k} />
        </header>
        {k === 1 && <Descubrir />}
        {k === 2 && <Estrella />}
        {k === 3 && <Pilares />}
        {k === 4 && <Camino today={today} />}
        {k === 5 && <Revision cycle={cycle} />}
      </div>
    </Sequence>
  )
}

function Entrada({ today }: { today: string }) {
  return (
    <Sequence id="sprint-lectura:entrada" length={0.7}>
      <EntradaBody today={today} />
    </Sequence>
  )
}

function EntradaBody({ today }: { today: string }) {
  const reveal = useReveal()
  const p = periodState(today)
  return (
    <div data-testid="plan-empty" data-sprint="solo-lectura">
      <div {...reveal(0)}>
        <a href="#/" className="hit pl-back -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[16px] text-ink-3" data-testid="sprint-back">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Proyectos
        </a>
      </div>
      <div {...reveal(0.04, 'mt-2')}>
        <Kicker>Periodo propuesto · 1 dic – 28 feb</Kicker>
      </div>
      <div {...reveal(0.08, 'mt-3')}>
        <H1>¿Qué quieres hacer posible durante los próximos 90 días?</H1>
      </div>
      <p {...reveal(0.2, 'mt-3 text-[17px] leading-[1.5] text-ink-2')}>El sprint se diseña paso a paso, una decisión cada vez, y nada cuenta hasta que lo apruebes.</p>
      <p {...reveal(0.26, 'mt-3 text-[16px] leading-[1.5] text-ink-2')} data-testid="sprint-status">
        Todavía no hay ningún sprint: ni borrador ni aprobado. Este recorrido muestra cómo será cada paso, con lo que aún está por definir.
      </p>
      <p {...reveal(0.3, 'mt-2 text-[15px] leading-[1.45] text-ink-3')} data-testid="sprint-period">
        {p.phase === 'en-curso' ? `Las fechas del periodo propuesto ya corren: día ${p.day} de ${p.total}.` : p.phase === 'antes' ? `El periodo propuesto empezaría el ${longDate(PERIOD.start)}.` : 'Las fechas del periodo propuesto ya pasaron.'}
      </p>
      <div {...reveal(0.36, 'mt-8')}>
        <OrbNav testId="plan-start" size={104} href={sceneHref(1)} label="Ver el recorrido" hint="Cinco pasos · solo lectura" />
      </div>
    </div>
  )
}

function Descubrir() {
  const reveal = useReveal()
  return (
    <div data-testid="scene-discover">
      <div {...reveal(0, 'pl-orb-enter flex justify-center pt-1 pb-3')}>
        <StarOrb size={64} seed />
      </div>
      <div {...reveal(0.08)}>
        <H1>Imagina que ya es 28 de febrero.</H1>
      </div>
      <p {...reveal(0.2, 'mt-3 text-[19px] leading-[1.45] text-ink-2')}>¿Qué te gustaría que fuera verdad gracias a tus proyectos?</p>
      <div {...reveal(0.3, 'mt-4')}>
        <p className="text-[15px] font-medium text-ink-3">
          Tu dirección
          <PendingTag />
        </p>
        <Undefined testId="intent-undefined">Todavía no has escrito ninguna. Aquí irá, con tus palabras, y se convertirá en tu estrella polar.</Undefined>
      </div>
      <div {...reveal(0.4, 'mt-6')}>
        <OrbNav testId="scene-next" href={sceneHref(2)} label="Siguiente: estrella polar" hint="Lo que tu dirección llegará a ser" />
      </div>
      <ReadOnlyNote />
    </div>
  )
}

function Estrella() {
  const reveal = useReveal()
  return (
    <div data-testid="scene-star">
      <div className="pl-in pl-orb-enter flex justify-center pt-2 pb-5">
        <StarOrb size={124} halo />
      </div>
      <div {...reveal(0.12)}>
        <p className="pl-title text-center text-[24px] leading-[1.35] text-ink" data-testid="north-star">
          Estrella polar
        </p>
        <p className="mt-1 text-center">
          <PendingTag />
        </p>
      </div>
      <section {...reveal(0.22, 'surface-quiet mt-5 rounded-[22px] px-4 py-4')} data-testid="star-why">
        <h2 className="text-[15px] font-medium text-ink-3">Por qué importa</h2>
        <p className="mt-1 text-[17px] leading-[1.5] text-ink-2 italic">Por definir: depende de la dirección que escribas.</p>
        <h2 className="mt-4 text-[15px] font-medium text-ink-3">Cómo sabremos que se ha conseguido</h2>
        <p className="mt-1 text-[17px] leading-[1.5] text-ink-2 italic" data-testid="star-signs">
          Por definir: serán el resultado de febrero de cada pilar.
        </p>
        <p className="mt-1 text-[15px] text-ink-3">El 28 de febrero.</p>
      </section>
      <div {...reveal(0.34, 'mt-6')}>
        <OrbNav testId="scene-next" href={sceneHref(3)} label="Siguiente: tres pilares" hint="La estrella polar se divide en tres caminos" />
      </div>
      <ReadOnlyNote />
    </div>
  )
}

const NONE = ['Por definir', 'Por definir', 'Por definir']

function Pilares() {
  const reveal = useReveal()
  return (
    <div data-testid="scene-pillars">
      <div {...reveal(0)}>
        <H1>Tres caminos hacia tu estrella polar</H1>
      </div>
      <p {...reveal(GAP, 'mt-3 text-[18px] leading-[1.55] text-ink-2')}>Cada pilar será una parte de lo que quieres conseguir, con su finalidad y lo que debería quedar hecho cada mes.</p>
      <div {...reveal(GAP * 2, 'mt-7')}>
        <Branches names={NONE} />
      </div>
      <ol className="mt-6" data-testid="pillar-paths">
        {NONE.map((_, i) => (
          <li key={i} {...reveal(0.5 + i * GAP, 'flex items-start gap-3 border-b border-[var(--line)] py-4 last:border-b-0')} data-testid="pillar-path">
            <span className="pl-mono mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[var(--line)] text-[15px] font-semibold text-ink" aria-hidden>
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="pl-title block text-[20px] leading-[1.3] text-ink">
                Pilar {i + 1}
                <PendingTag />
              </span>
              <span className="mt-1 block text-[16px] leading-[1.5] text-ink-2 italic">Sin nombre ni finalidad en tus datos.</span>
            </span>
          </li>
        ))}
      </ol>
      <p {...reveal(0.95, 'mt-3 text-[15px] leading-[1.5] text-ink-3')} data-testid="pillar-relations">
        Ningún proyecto está relacionado con un pilar: esa relación no existe en tus datos y no se deduce.
      </p>
      <div {...reveal(0.7, 'mt-8')}>
        <OrbNav testId="scene-next" href={sceneHref(4)} label="Siguiente: mi camino de 90 días" hint="Diciembre, enero y febrero" />
      </div>
      <ReadOnlyNote />
    </div>
  )
}

function Camino({ today }: { today: string }) {
  const reveal = useReveal()
  const p = periodState(today)
  return (
    <div data-testid="scene-path">
      {/* The panorama of the 90 days: the months of the proposed period, today's marked. */}
      <div className="relative" data-testid="timeline" role="group" aria-label="Meses del periodo propuesto">
        <span aria-hidden {...reveal(0.05, 'absolute top-[29px] right-[16.6%] left-[16.6%] h-[2px] rounded-full bg-[linear-gradient(90deg,rgb(214,206,240),rgb(150,176,226),rgb(226,190,200))]')} />
        <ol className="relative grid grid-cols-3">
          {MONTHS.map((m, i) => {
            const on = p.months[i].state === 'actual'
            return (
              <li key={m.key} className="flex flex-col items-center gap-1 py-0.5" data-testid="timeline-month" data-state={p.months[i].state} aria-current={on ? 'date' : undefined}>
                <span {...reveal(0.1 + i * GAP, 'grid h-[58px] place-items-center')}>
                  <span className="pl-node grid place-items-center text-[15px] font-semibold text-[#2c3350]" data-on={on ? 'true' : 'false'} style={{ width: on ? 56 : 42, height: on ? 56 : 42 }} aria-hidden>
                    {m.short}
                  </span>
                </span>
                <span className={`text-[16px] ${on ? 'font-semibold text-ink' : 'text-ink-3'}`}>{m.label}</span>
              </li>
            )
          })}
        </ol>
      </div>
      <p {...reveal(0.3, 'mt-3 text-[16px] leading-[1.5] text-ink-2')} data-testid="hours-line">
        Horas por semana para estos proyectos: <span className="italic">por definir.</span> Sin esa cifra no se calcula la carga de ningún mes.
      </p>
      <section className="mt-5" data-testid="month-results">
        {MONTHS.map((m, i) => (
          <div key={m.key} {...reveal(0.42 + i * GAP, 'border-b border-[var(--line)] py-3 last:border-b-0')} data-testid="month-result">
            <p className="pl-title text-[19px] leading-[1.3] text-ink">
              Al final de {m.label.toLowerCase()}
              <PendingTag />
            </p>
            <ol className="mt-2 flex flex-col gap-1.5">
              {[0, 1, 2].map((j) => (
                <li key={j} className="flex items-center gap-2.5 text-[16px] leading-[1.45] text-ink-2 italic">
                  <PillarNode i={j} size={26} />
                  Resultado del pilar {j + 1}: por definir
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[15px] leading-[1.45] text-ink-3">Acciones asignadas: ninguna.</p>
          </div>
        ))}
      </section>
      <div {...reveal(0.8, 'mt-6')}>
        <OrbNav testId="scene-next" href={sceneHref(5)} label="Siguiente: revisar" hint="La síntesis antes de aprobar" />
      </div>
      <ReadOnlyNote />
    </div>
  )
}

function Revision({ cycle }: { cycle: Cycle }) {
  const reveal = useReveal()
  return (
    <div data-testid="scene-review">
      <div {...reveal(0)}>
        <H1>Lo que se revisaría antes de aprobar</H1>
      </div>
      <div {...reveal(0.1, 'mt-5 flex items-center gap-4')}>
        <StarOrb size={52} />
        <p className="min-w-0 flex-1 text-[19px] leading-[1.45] font-medium text-ink" data-testid="summary-star">
          Estrella polar
          <PendingTag />
        </p>
      </div>
      <ol {...reveal(0.2, 'mt-4')} data-testid="summary-pillars">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-3 border-b border-[var(--line)] py-2.5 last:border-b-0">
            <PillarNode i={i} size={28} />
            <p className="text-[18px] leading-[1.3] font-medium text-ink">
              Pilar {i + 1}
              <PendingTag />
            </p>
          </li>
        ))}
      </ol>
      <div {...reveal(0.3, 'mt-3 grid grid-cols-3 gap-2')} data-testid="summary-months">
        {MONTHS.map((m) => (
          <div key={m.key} className="surface-quiet flex min-h-14 flex-col items-center justify-center rounded-[16px] px-1 py-2" data-testid="summary-month">
            <span className="text-[15px] font-semibold text-ink">{m.short}</span>
            <span className="text-[14px] text-ink-3 italic">sin carga</span>
          </div>
        ))}
      </div>
      <section {...reveal(0.42, 'mt-6')} data-testid="review">
        <h2 className="pl-title text-[22px] leading-[1.3] text-ink">Qué conviene revisar antes de comenzar</h2>
        <p className="mt-2 text-[17px] leading-[1.5] text-ink-2">
          Nada que revisar todavía: no hay borrador. Cuando exista, aquí aparecerán agrupadas las horas sin confirmar, las decisiones pendientes, los estados por aclarar y las dependencias que queden fuera del sprint.
        </p>
      </section>
      <section {...reveal(0.5, 'surface mt-6 rounded-[22px] px-4 py-4')} data-testid="approval" data-sprint="solo-lectura">
        <p className="text-[17px] leading-[1.5] text-ink">No hay nada que aprobar: no existe ningún sprint.</p>
        <p className="mt-2 text-[16px] leading-[1.5] text-ink-2">
          El periodo del {shortDate(PERIOD.start)} al {shortDate(PERIOD.end)} sigue siendo una propuesta. El ciclo ya registrado ({shortDate(cycle.start)} – {shortDate(cycle.end)}) es otro y sigue igual.
        </p>
      </section>
      <div {...reveal(0.6, 'mt-6')}>
        <OrbNav testId="scene-next" href="#/" label="Volver a proyectos" />
      </div>
    </div>
  )
}
