import { useState, type ReactNode } from 'react'
import { Label } from '../../../components/ui/Label'
import type { Cycle } from '../domain/types'
import { PERIOD, periodState, type Provenance } from './orientacion'
import { useReveal } from './visual/Aparicion'

/**
 * P90-1 · Small pieces of the orientation layer. Read-only, no state, no storage.
 * Every text says where it comes from, so a confirmed fact never looks like a calculation,
 * and nothing the data does not say looks like a fact.
 */

/** Where a text comes from. The first four are a value's provenance (`Provenance` in orientacion.ts). */
export type Origin = Provenance | 'anotado' | 'calculo' | 'por-definir'

const ORIGIN_TEXT: Record<Origin, string> = {
  dossier: 'Del dossier',
  cambiado: 'Cambiado en ELYUM',
  elyum: 'Escrito en ELYUM',
  'sin-confirmar': 'Origen sin confirmar',
  anotado: 'Anotado por ti',
  calculo: 'Cálculo',
  'por-definir': 'Por definir',
}

/** P90-1B · The prototype's tags (DossierTag, PendingTag, LocalTag): a small Mono pill, one tint per kind of source. */
const ORIGIN_TONE: Record<Origin, string> = {
  dossier: 'text-ink-2 bg-[color-mix(in_srgb,#c9d3e6_55%,transparent)]',
  cambiado: 'text-ink-2 bg-[color-mix(in_srgb,#c9d3e6_55%,transparent)]',
  elyum: 'text-ink-2 bg-[color-mix(in_srgb,#c9d3e6_55%,transparent)]',
  'sin-confirmar': 'text-ink-3 border border-dashed border-[color-mix(in_srgb,var(--ink-3)_45%,transparent)]',
  anotado: 'text-ink-2 bg-[color-mix(in_srgb,#c9d3e6_55%,transparent)]',
  calculo: 'text-electric bg-[color-mix(in_srgb,var(--color-electric)_10%,transparent)]',
  'por-definir': 'text-ink-2 bg-[color-mix(in_srgb,#e8c88f_38%,transparent)]',
}

export function OriginTag({ origin }: { origin: Origin }) {
  return (
    <span data-origin={origin} className={`pl-mono inline-flex min-h-6 shrink-0 items-center rounded-full px-2 py-0.5 text-[14px] leading-[1.2] font-medium whitespace-nowrap ${ORIGIN_TONE[origin]}`}>
      {ORIGIN_TEXT[origin]}
    </span>
  )
}

/** What the tags mean, once per screen. */
export function OriginLegend() {
  return (
    <details className="surface-quiet mb-2 rounded-[18px] px-4 py-1 text-[15px] leading-[1.45] text-ink-3" data-testid="origin-legend">
      <summary className="hit flex min-h-11 cursor-pointer items-center select-none text-[16px] font-medium text-ink-2">De dónde sale cada dato</summary>
      <ul className="mt-1 flex flex-col gap-2 pb-3">
        <li className="flex items-start gap-2"><OriginTag origin="dossier" /> Lo que dice tu dossier, tal cual se importó y sin cambios desde entonces.</li>
        <li className="flex items-start gap-2"><OriginTag origin="cambiado" /> Venía del dossier, pero ahora dice otra cosa. Se muestra también el original.</li>
        <li className="flex items-start gap-2"><OriginTag origin="elyum" /> Lo escribiste en ELYUM: no viene de ningún dossier.</li>
        <li className="flex items-start gap-2"><OriginTag origin="anotado" /> Lo que anotaste en ELYUM, como la siguiente acción.</li>
        <li className="flex items-start gap-2"><OriginTag origin="sin-confirmar" /> Los datos no permiten saber de dónde viene.</li>
        <li className="flex items-start gap-2"><OriginTag origin="calculo" /> Lo que ELYUM deduce de esos datos. No se guarda.</li>
        <li className="flex items-start gap-2"><OriginTag origin="por-definir" /> Lo que los datos todavía no dicen.</li>
      </ul>
    </details>
  )
}

/**
 * A question of the reading card, with its answer below. P90-1B: the question is a Mono label (structure),
 * the answer is read in Plex Sans; `at` places it in the card's sequential appearance.
 */
export function Question({ q, children, testId, at }: { q: string; children: ReactNode; testId?: string; at?: number }) {
  const reveal = useReveal()
  const r = at === undefined ? { className: 'mt-7 first:mt-0' } : reveal(at, 'mt-7 first:mt-0')
  return (
    <section className={r.className} style={r.style} data-testid={testId}>
      <h2 className="pl-mono mb-2 text-[14px] leading-[1.3] font-medium tracking-[0.03em] text-ink-3 uppercase">{q}</h2>
      <div className="flex flex-col gap-2.5">{children}</div>
    </section>
  )
}

/** One line of an answer: the text, and its origin. */
export function Said({ origin, children, testId }: { origin: Origin; children: ReactNode; testId?: string }) {
  return (
    <div className="flex flex-col items-start gap-1" data-testid={testId} data-origin={origin}>
      <OriginTag origin={origin} />
      <div className={`text-[17px] leading-[1.5] ${origin === 'por-definir' ? 'text-ink-2 italic' : 'text-ink'}`}>{children}</div>
    </div>
  )
}

/** Folds opened in this visit, so coming back from a reading card finds the map as it was (memory only, nothing stored). */
const opened = new Set<string>()

/**
 * A closed block that opens on demand («Comprender», «Trazabilidad», each area of a map). P90-1B: the
 * prototype's `More`: a clear title, a one-line summary, and its content coming in piece by piece only when
 * the person opens it (never with reduced movement, see platino.css). `memo`: remember it open in this visit.
 * `lead`: something drawn before the title. `flush`: rows that carry their own padding (the map's task lists).
 */
export function Fold({ title, hint, children, testId, memo, lead, id, flush }: { title: ReactNode; hint?: ReactNode; children: ReactNode; testId?: string; memo?: string; lead?: ReactNode; id?: string; flush?: boolean }) {
  const [anim, setAnim] = useState(false)
  return (
    <details
      id={id}
      className="group surface-quiet mt-3 rounded-[20px]"
      data-testid={testId}
      data-anim={anim ? 'true' : undefined}
      open={memo ? opened.has(memo) : undefined}
      onToggle={(e) => {
        const isOpen = (e.currentTarget as HTMLDetailsElement).open
        if (memo) (isOpen ? opened.add(memo) : opened.delete(memo))
        if (isOpen && !anim) {
          setAnim(true)
          setTimeout(() => setAnim(false), 700)
        }
      }}
    >
      <summary className="hit flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 select-none [&::-webkit-details-marker]:hidden">
        {lead}
        <div className="min-w-0 flex-1">
          <div className="text-[17px] leading-[1.35] font-medium text-ink">{title}</div>
          {hint && <div className="mt-0.5 text-[15px] leading-[1.4] text-ink-3">{hint}</div>}
        </div>
        <svg aria-hidden viewBox="0 0 16 16" className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-90">
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className={`pl-open border-t border-[var(--line)] ${flush ? 'pt-1 pb-1' : 'px-4 pt-3 pb-4'}`}>{children}</div>
    </details>
  )
}

const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/**
 * The new 90-day plan, from today's date. It is a period only: its content (north star, pillars,
 * actions) does not exist in the data yet, and says so. The historic cycle is shown apart, unchanged.
 */
/**
 * P90-F03 · The 90-day period is a PROPOSAL: there is no stored sprint and nothing here can approve one.
 * The card says so in every phase and only places today in the calendar; it never speaks as if a
 * sprint were running. The historic cycle is shown apart, unchanged.
 */
export function PeriodCard({ today, cycle }: { today: string; cycle: Cycle }) {
  const p = periodState(today)
  return (
    <section className="mt-1 mb-2" data-testid="period" data-phase={p.phase}>
      <div className="surface rounded-[24px] px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <Label>Periodo propuesto · 90 días</Label>
          <OriginTag origin="por-definir" />
        </div>
        <p className="pl-title mt-2.5 text-[20px] leading-[1.3] text-ink" data-testid="period-range">
          Del {shortDate(PERIOD.start)} al {shortDate(PERIOD.end)}
        </p>
        <p className="mt-1 text-[16px] leading-[1.45] text-ink-2" data-testid="period-day">
          {p.phase === 'en-curso'
            ? `Hoy cae en el día ${p.day} de los ${p.total} del periodo; quedan ${dias(p.daysLeft)}, contando hoy.`
            : p.phase === 'antes'
              ? `Empezaría dentro de ${dias(p.daysLeft)}.`
              : 'Las fechas del periodo ya pasaron.'}
        </p>
        <ol className="mt-2.5 grid grid-cols-3 gap-1.5" aria-label="Meses del periodo propuesto">
          {p.months.map((m) => (
            <li
              key={m.key}
              data-testid="period-month"
              data-state={m.state}
              aria-current={m.state === 'actual' ? 'date' : undefined}
              className={`pl-mono flex min-h-9 items-center justify-center rounded-full border text-[14px] ${m.state === 'actual' ? 'border-[color-mix(in_srgb,var(--color-electric)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-electric)_8%,transparent)] font-medium text-electric' : m.state === 'pasado' ? 'border-[var(--line)] text-ink-4' : 'border-[var(--line)] text-ink-2'}`}
            >
              {m.label}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[15px] leading-[1.45] text-ink-2 italic" data-testid="period-plan" data-origin="por-definir">
          No hay ningún sprint aprobado. Estrella polar, pilares y acciones están por definir: todavía no están en tus datos.
        </p>
        <p className="mt-2 text-[14px] leading-[1.45] text-ink-3" data-testid="period-cycle">
          El ciclo ya registrado ({shortDate(cycle.start)} – {shortDate(cycle.end)}) es otro y sigue igual.
        </p>
        {/* P90-1B · The design of the sprint, scene by scene: read-only in ELYUM (nothing to approve yet). */}
        <a href="#/sprint" className="hit mt-3 flex min-h-11 items-center justify-between gap-3 border-t border-[var(--line)] pt-3 text-[16px] font-medium text-electric" data-testid="period-sprint">
          Ver el diseño del sprint de 90 días
          <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0">
            <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </section>
  )
}
