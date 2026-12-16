import { useRef, useState, type ReactNode } from 'react'
import { Inline } from '../inline'
import { GAP, useReveal, useRunning, useStill } from '../visual/Aparicion'
import { PillarNode, StarOrb } from '../visual/Orbe'
import { MONTHS, SEVERITY_LABEL, hours, type Month, type MonthLoad, type Severity } from './modelo'

/**
 * P90-1B · The pieces of the 90-day sprint scenes, ported from the approved prototype (e8c771b: prototipo/kit.tsx
 * and the shared parts of prototipo/sprint.tsx). Presentation only: they read what they are given and
 * never write. The movement is CSS only (no framer-motion), and none with reduced movement.
 */

export const SCENES = ['Descubrir', 'Estrella polar', 'Tres pilares', 'Mi camino de 90 días', 'Revisar y aprobar']
export const sceneHref = (n: number) => `#/sprint/${n}`
export const go = (hash: string) => {
  window.location.hash = hash
}

export const field = 'w-full rounded-[16px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-[18px] leading-[1.45] text-ink focus:outline-2 focus:outline-[var(--color-electric)]'
export const chip =
  'hit pl-chip inline-flex min-h-11 items-center justify-center rounded-full border border-[rgba(255,255,255,0.85)] bg-[linear-gradient(180deg,rgba(255,255,255,0.9),rgba(236,238,245,0.75))] px-4 text-[16px] font-medium text-ink shadow-[inset_0_1px_0_#fff,0_6px_14px_-10px_rgba(30,34,60,0.45),0_0_0_1px_rgba(120,128,156,0.14)]'

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="inline-flex items-center gap-2 text-[14px] font-medium tracking-[0.07em] text-ink-3 uppercase before:h-px before:w-4 before:bg-[linear-gradient(90deg,rgba(167,139,250,0.9),rgba(58,130,246,0.7))] before:content-['']">{children}</p>
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-[31px] leading-[1.15] font-semibold text-balance text-ink">{children}</h1>
}

export function Primary({ children, onClick, testId }: { children: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="hit inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-[var(--control)] bg-[linear-gradient(180deg,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.04)_46%,rgba(0,0,0,0.18)_100%)] px-5 py-2 text-center text-[17px] leading-[1.25] font-medium tracking-[0.005em] text-[var(--control-ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_0_0_1px_rgba(255,255,255,0.08),0_12px_28px_-12px_rgba(8,26,50,0.55),0_2px_4px_rgba(8,26,50,0.25)] active:scale-[0.985] active:brightness-110"
    >
      {children}
    </button>
  )
}

export function Secondary({ children, onClick, testId }: { children: ReactNode; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className={`${chip} min-h-12 px-5 font-normal`}>
      {children}
    </button>
  )
}

/** A row that opens something. */
export function Row({ href, title, sub, testId, done }: { href: string; title: string; sub?: ReactNode; testId?: string; done?: boolean }) {
  return (
    <a href={href} data-testid={testId} className="hit flex min-h-14 items-center gap-3 border-b border-[var(--line)] py-3 last:border-b-0 active:opacity-70">
      <div className="min-w-0 flex-1">
        <p className={`text-[17px] leading-[1.4] ${done ? 'text-ink-4 line-through' : 'text-ink'}`}>
          <Inline text={title} />
        </p>
        {sub && <div className="mt-1 text-[15px] leading-[1.45] text-ink-3">{sub}</div>}
      </div>
      <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0 text-ink-4">
        <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  )
}

/** Sections opened in this visit, so coming back from a task finds them as they were (memory only). */
const opened = new Set<string>()

/** A section closed until opened: a clear name, an optional one-line summary, the detail inside (prototype `More`). */
export function More({ title, count, hint, lead, children, testId, id }: { title: ReactNode; count?: number; hint?: ReactNode; lead?: ReactNode; children: ReactNode; testId?: string; id?: string }) {
  const [anim, setAnim] = useState(false)
  const asked = useRef(false)
  return (
    <details
      className="group border-b border-[var(--line)] last:border-b-0"
      data-testid={testId}
      data-anim={anim ? 'true' : undefined}
      open={id ? opened.has(id) : undefined}
      onToggle={(e) => {
        const open = (e.currentTarget as HTMLDetailsElement).open
        if (id) (open ? opened.add(id) : opened.delete(id))
        if (open && asked.current) {
          setAnim(true)
          setTimeout(() => setAnim(false), 700)
        }
        asked.current = false
      }}
    >
      <summary onClick={() => (asked.current = true)} className="hit flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 select-none [&::-webkit-details-marker]:hidden">
        {lead}
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-[1.35] font-medium text-ink">
            {title}
            {count !== undefined && <span className="tabular ml-1.5 font-normal text-ink-3">{count}</span>}
          </span>
          {hint && <span className="mt-0.5 block text-[15px] leading-[1.4] text-ink-3">{hint}</span>}
        </span>
        <svg aria-hidden viewBox="0 0 16 16" className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-90">
          <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="pl-open pb-4">{children}</div>
    </details>
  )
}

export const tag = 'pl-mono ml-1.5 inline-flex min-h-6 items-center rounded-full px-2 py-0.5 align-middle text-[14px] leading-[1.2] font-medium whitespace-nowrap normal-case'

/** Marks a LOCAL CALCULATION: a fact of the data, computed on the device, not an AI opinion. */
export function LocalTag() {
  return <span className={`${tag} pl-tag-calc bg-[#e7e9ef] tracking-[0.03em] text-ink-3`}>Cálculo local</span>
}

/** «Escrita por ti»: what the person wrote (not a decision yet: that is the approval). */
export function MineTag() {
  return <span className={`${tag} pl-tag-mine bg-[#dff1e8] text-[#094d33]`}>Escrita por ti</span>
}

/** «Por definir»: nothing in the data says it yet. */
export function PendingTag() {
  return <span className={`${tag} pl-tag-pending bg-[#f7ead2] text-[#5f3a00]`}>Por definir</span>
}

const KIND_STYLE: Record<string, string> = {
  ejecutable: 'bg-[#e2eafa] text-electric',
  decision: 'bg-[#f7ead2] text-[#5f3a00]',
  bloqueada: 'bg-[#e7e9ef] text-ink-3',
  revision: 'bg-[#dff1e8] text-[#094d33]',
  terminada: 'bg-transparent text-ink-4',
}

/** What a planned action is right now: can be done, needs a decision, blocked, waiting for review. */
export function KindTag({ kind, label }: { kind: string; label: string }) {
  return <span className={`pl-mono pl-kind inline-flex min-h-6 items-center rounded-full px-2 py-0.5 text-[14px] leading-[1.2] font-medium whitespace-nowrap ${KIND_STYLE[kind] ?? ''}`} data-kind={kind}>{label}</span>
}

const SEVERITY_STYLE: Record<Severity, string> = {
  informativa: 'bg-[#e7e9ef] text-[#343c50]',
  decision: 'bg-[#fbf0dc] text-[#5f3a00]',
  corregir: 'bg-[#fbe6e6] text-[#7f1d1d]',
}
export function SeverityTag({ s }: { s: Severity }) {
  return (
    <span className={`pl-severity inline-flex min-h-6 items-center rounded-full px-2 py-0.5 text-[14px] leading-[1.2] font-medium whitespace-nowrap ${SEVERITY_STYLE[s]}`} data-severity={s} data-testid="severity">
      {SEVERITY_LABEL[s]}
    </span>
  )
}

/** Where I am in the five scenes; every scene `can` reach is one tap away. */
export function SceneProgress({ k, can }: { k: number; can: (n: number) => boolean }) {
  return (
    <nav aria-label="Escenas del diseño" className="mt-1 flex gap-1" data-testid="scene-progress">
      {SCENES.map((name, i) => {
        const n = i + 1
        const on = n === k
        const reach = can(n) && !on
        const bar = <span className={`h-1.5 w-full rounded-full ${on ? 'bg-[var(--color-electric)]' : can(n) ? 'bg-[color-mix(in_srgb,var(--color-electric)_35%,transparent)]' : 'bg-[var(--line)]'}`} />
        return reach ? (
          <a key={name} href={sceneHref(n)} aria-label={`Escena ${n}: ${name}`} className="hit flex min-h-11 flex-1 items-center">
            {bar}
          </a>
        ) : (
          <span key={name} aria-current={on ? 'step' : undefined} aria-label={`Escena ${n}: ${name}`} role="img" className="flex min-h-11 flex-1 items-center">
            {bar}
          </span>
        )
      })}
    </nav>
  )
}

export function SceneKicker({ k }: { k: number }) {
  return (
    <p className="text-[14px] font-medium tracking-[0.02em] text-ink-3 uppercase" data-testid="scene-kicker">
      {k} de 5 · {SCENES[k - 1]}
    </p>
  )
}

export function BackLink({ href, label, testId }: { href: string; label: string; testId?: string }) {
  return (
    <a href={href} className="hit pl-back -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[16px] text-ink-3" data-testid={testId} aria-label={label}>
      <svg aria-hidden viewBox="0 0 16 16" className="size-4">
        <path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Anterior
    </a>
  )
}

const X = [50, 150, 250]

/**
 * The north star opening into three paths: lines of light grow from the orb to each pillar. With a pillar
 * selected, the other two paths and nodes step back and a light runs down the chosen one (presentation only).
 * `names`: what each node is called for screen readers; without `onSelect` the nodes are not buttons.
 */
export function Branches({ names, selected, onSelect }: { names: string[]; selected?: number | null; onSelect?: (i: number) => void }) {
  const running = useRunning()
  const still = useStill()
  const reveal = useReveal()
  const has = selected !== null && selected !== undefined
  return (
    <div className="mx-auto w-full max-w-[380px]" data-testid="pillar-branches" data-selected={has ? selected : ''}>
      <div className="flex justify-center" aria-hidden>
        <StarOrb size={64} />
      </div>
      <svg viewBox="0 0 300 64" preserveAspectRatio="none" className="-mt-1 block h-[64px] w-full" aria-hidden>
        <defs>
          <linearGradient id="pl-camino-luz" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(214,206,240)" />
            <stop offset="0.55" stopColor="rgb(150,176,226)" />
            <stop offset="1" stopColor="rgb(226,190,200)" />
          </linearGradient>
        </defs>
        {X.map((x, i) => (
          <path
            key={x}
            d={`M150 0 C150 34 ${x} 26 ${x} 64`}
            pathLength={1}
            className={`pl-camino ${running ? 'pl-line-draw' : ''}`}
            style={{ animationDelay: `${Math.round((0.12 + i * GAP) * 1000)}ms`, opacity: has && i !== selected ? 0.22 : 1 }}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {has && (
          <path
            key={`luz-${selected}`}
            d={`M150 0 C150 34 ${X[selected!]} 26 ${X[selected!]} 64`}
            pathLength={1}
            className={`pl-camino-elegido ${still ? '' : 'pl-line-draw'}`}
            vectorEffect="non-scaling-stroke"
            data-testid="pillar-light"
          />
        )}
      </svg>
      <div className="grid grid-cols-3 justify-items-center">
        {names.map((name, i) => {
          const style = { transform: `scale(${has ? (i === selected ? 1.14 : 0.92) : 1})`, opacity: has && i !== selected ? 0.5 : 1 }
          const node = <PillarNode i={i} size={44} on={!has || i === selected} />
          return (
            <span key={i} {...reveal(0.4 + i * GAP)}>
              {onSelect ? (
                <button type="button" aria-label={`Abrir el pilar ${i + 1}: ${name}`} aria-pressed={selected === i} onClick={() => onSelect(i)} className="hit pl-pillar-node grid min-h-11 min-w-11 place-items-center rounded-full" style={style} data-testid="pillar-node">
                  {node}
                </button>
              ) : (
                <span className="pl-pillar-node grid min-h-11 min-w-11 place-items-center rounded-full" data-testid="pillar-node" role="img" aria-label={`Pilar ${i + 1}: ${name}`}>
                  {node}
                </span>
              )}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/**
 * December → January → February as three metal orbs on one line of light: the panorama of the 90 days and
 * the month selector. With `loads`, each month shows its estimated work and hours. `current`: today's month.
 */
export function Timeline({ month, onPick, loads, testId = 'timeline' }: { month: Month; onPick: (m: Month) => void; loads?: MonthLoad[]; testId?: string }) {
  const reveal = useReveal()
  return (
    <div className="relative" data-testid={testId} role="group" aria-label="Meses del sprint">
      <span aria-hidden {...reveal(0.05, 'absolute top-[29px] right-[16.6%] left-[16.6%] h-[2px] rounded-full bg-[linear-gradient(90deg,rgb(214,206,240),rgb(150,176,226),rgb(226,190,200))]')} />
      <div className="relative grid grid-cols-3">
        {MONTHS.map((m, i) => {
          const on = m.key === month
          const l = loads?.find((x) => x.month === m.key)
          const over = l && l.known > l.capacity
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={on}
              aria-label={l ? `${m.label}: ${hours(l.known)} de trabajo estimado para ${hours(l.capacity)} disponibles` : m.label}
              onClick={() => onPick(m.key)}
              data-testid="timeline-month"
              className="hit flex min-h-11 flex-col items-center gap-1 py-0.5"
            >
              <span {...reveal(0.1 + i * GAP, 'grid h-[58px] place-items-center')}>
                <span className="pl-node pl-month-node grid place-items-center text-[15px] font-semibold text-[#2c3350]" data-on={on ? 'true' : 'false'} style={{ width: on ? 56 : 42, height: on ? 56 : 42 }}>
                  {m.short}
                </span>
              </span>
              <span className={`text-[16px] ${on ? 'font-semibold text-ink' : 'text-ink-3'}`}>{m.label}</span>
              {l && (
                <span className={`tabular text-center text-[14px] leading-[1.35] ${over ? 'pl-warn text-[#5f3a00]' : 'text-ink-3'}`} data-testid="timeline-load">
                  {hours(l.known)}
                  <br />
                  de {hours(l.capacity)}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Qué sucede · Por qué importa · Qué decisión puedes tomar. */
export function Explain({ what, why, decide }: { what: ReactNode; why: ReactNode; decide: ReactNode }) {
  const row = (k: string, v: ReactNode, id: string) => (
    <div className="mt-2 first:mt-0" data-testid={`explain-${id}`}>
      <dt className="text-[15px] font-medium text-ink-3">{k}</dt>
      <dd className="text-[17px] leading-[1.45] text-ink">{v}</dd>
    </div>
  )
  return (
    <dl>
      {row('Qué sucede', what, 'what')}
      {row('Por qué importa', why, 'why')}
      {row('Qué decisión puedes tomar', decide, 'decide')}
    </dl>
  )
}
