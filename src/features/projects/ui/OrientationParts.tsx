import type { ReactNode } from 'react'
import { Label } from '../../../components/ui/Label'
import type { Cycle } from '../domain/types'
import { PERIOD, periodState } from './orientacion'

/**
 * P90-1 · Small pieces of the orientation layer. Read-only, no state, no storage.
 * Every text says where it comes from, so a confirmed fact never looks like a calculation,
 * and nothing the data does not say looks like a fact.
 */

export type Origin = 'dossier' | 'anotado' | 'calculo' | 'por-definir'

const ORIGIN_TEXT: Record<Origin, string> = {
  dossier: 'Del dossier',
  anotado: 'Anotado por ti',
  calculo: 'Cálculo',
  'por-definir': 'Por definir',
}

const ORIGIN_TONE: Record<Origin, string> = {
  dossier: 'text-ink-2 border border-[var(--line)]',
  anotado: 'text-ink-2 border border-[var(--line)]',
  calculo: 'text-electric bg-[color-mix(in_srgb,var(--color-electric)_8%,transparent)]',
  'por-definir': 'text-ink-3 border border-dashed border-[color-mix(in_srgb,var(--ink-3)_45%,transparent)]',
}

export function OriginTag({ origin }: { origin: Origin }) {
  return (
    <span data-origin={origin} className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] tracking-[0.02em] whitespace-nowrap ${ORIGIN_TONE[origin]}`}>
      {ORIGIN_TEXT[origin]}
    </span>
  )
}

/** What the four tags mean, once per screen. */
export function OriginLegend() {
  return (
    <details className="surface-quiet mb-2 rounded-[16px] px-4 py-2.5 text-[13px] leading-[1.5] text-ink-3" data-testid="origin-legend">
      <summary className="hit cursor-pointer select-none text-ink-2">De dónde sale cada dato</summary>
      <ul className="mt-2 flex flex-col gap-1.5 pb-1">
        <li className="flex items-start gap-2"><OriginTag origin="dossier" /> Lo que dice tu dossier, tal cual se importó.</li>
        <li className="flex items-start gap-2"><OriginTag origin="anotado" /> Lo que anotaste en ELYUM.</li>
        <li className="flex items-start gap-2"><OriginTag origin="calculo" /> Lo que ELYUM deduce de esos datos. No se guarda.</li>
        <li className="flex items-start gap-2"><OriginTag origin="por-definir" /> Lo que los datos todavía no dicen.</li>
      </ul>
    </details>
  )
}

/** A question of the reading card, with its answer below. */
export function Question({ q, children, testId }: { q: string; children: ReactNode; testId?: string }) {
  return (
    <section className="mt-6 first:mt-0" data-testid={testId}>
      <h2 className="mb-2 text-[13px] tracking-[0.04em] text-ink-3">{q}</h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  )
}

/** One line of an answer: the text, and its origin. */
export function Said({ origin, children, testId }: { origin: Origin; children: ReactNode; testId?: string }) {
  return (
    <div className="flex flex-col items-start gap-1" data-testid={testId} data-origin={origin}>
      <OriginTag origin={origin} />
      <div className={`text-[15px] leading-[1.5] ${origin === 'por-definir' ? 'text-ink-3 italic' : 'text-ink'}`}>{children}</div>
    </div>
  )
}

/** A closed block that opens on demand («Comprender», «Trazabilidad», each area of a map). */
export function Fold({ title, hint, children, testId }: { title: ReactNode; hint?: ReactNode; children: ReactNode; testId?: string }) {
  return (
    <details className="group surface-quiet mt-3 rounded-[18px]" data-testid={testId}>
      <summary className="hit flex cursor-pointer list-none items-start gap-3 px-4 py-3.5 select-none [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] text-ink">{title}</div>
          {hint && <div className="mt-0.5 text-[13px] leading-[1.45] text-ink-3">{hint}</div>}
        </div>
        <svg aria-hidden viewBox="0 0 16 16" className="mt-1 size-4 shrink-0 text-ink-4 transition-transform group-open:rotate-90">
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="border-t border-[var(--line)] px-4 pt-3 pb-4">{children}</div>
    </details>
  )
}

const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

/**
 * The new 90-day plan, from today's date. It is a period only: its content (north star, pillars,
 * actions) does not exist in the data yet, and says so. The historic cycle is shown apart, unchanged.
 */
export function PeriodCard({ today, cycle }: { today: string; cycle: Cycle }) {
  const p = periodState(today)
  return (
    <section className="mt-1 mb-2" data-testid="period">
      <div className="surface rounded-[22px] px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <Label>Plan de 90 días</Label>
          <OriginTag origin="calculo" />
        </div>
        <p className="mt-2 text-[17px] leading-[1.3] font-medium text-ink">
          <span data-testid="period-day">{p.phase === 'en-curso' ? `Día ${p.day} de ${p.total}` : p.phase === 'antes' ? `Empieza en ${dias(p.daysLeft)}` : 'Terminado'}</span>
          {p.phase === 'en-curso' && <span className="font-normal text-ink-2"> · quedan {dias(p.daysLeft)}, contando hoy</span>}
        </p>
        <ol className="mt-2.5 grid grid-cols-3 gap-1.5" aria-label="Meses del plan">
          {p.months.map((m) => (
            <li
              key={m.key}
              data-testid="period-month"
              data-state={m.state}
              aria-current={m.state === 'actual' ? 'step' : undefined}
              className={`flex h-8 items-center justify-center rounded-full border text-[13px] ${m.state === 'actual' ? 'border-[color-mix(in_srgb,var(--color-electric)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-electric)_8%,transparent)] font-medium text-electric' : m.state === 'pasado' ? 'border-[var(--line)] text-ink-4 line-through' : 'border-[var(--line)] text-ink-2'}`}
            >
              {m.label}
            </li>
          ))}
        </ol>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] leading-[1.45] text-ink-3" data-testid="period-plan" data-origin="por-definir">
          <OriginTag origin="por-definir" />
          <span className="italic">Estrella polar, pilares y acciones: todavía no están en tus datos.</span>
        </p>
        <p className="mt-2 text-[12.5px] leading-[1.45] text-ink-3" data-testid="period-cycle">
          Plan nuevo, del {shortDate(PERIOD.start)} al {shortDate(PERIOD.end)}. El ciclo ya registrado ({shortDate(cycle.start)} – {shortDate(cycle.end)}) sigue igual.
        </p>
      </div>
    </section>
  )
}
