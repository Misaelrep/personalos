import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { setCondition } from '../../domain/ops'
import { changeStatus } from '../../domain/operations'
import type { Task } from '../../domain/types'
import { STAGE_LABEL } from '../../ui/labels'
import { PERIOD, localToday } from '../../ui/orientacion'
import { stageOf } from '../../ui/view'
import {
  KIND_LABEL,
  MONTHS,
  affectedActions,
  approve,
  categoriesOf,
  daysUntil,
  focusNow,
  hours,
  kindOf,
  monthOf,
  monthOrientation,
  needText,
  needs,
  planned,
  projectsOfPillar,
  recordsText,
  reviewPlan,
  type Category,
  type Focus,
  type Month,
  type OutsideDep,
  type PlannedItem,
  type Review,
  type Sprint,
} from '../../ui/sprint/modelo'
import {
  Branches,
  Explain,
  H1,
  Kicker,
  KindTag,
  LocalTag,
  MineTag,
  More,
  Primary,
  Row,
  SCENES,
  SceneKicker,
  SceneProgress,
  Secondary,
  SeverityTag,
  Timeline,
  chip,
  field,
  go,
  sceneHref,
  tag,
} from '../../ui/sprint/piezas'
import { GAP, Sequence, useReveal } from '../../ui/visual/Aparicion'
import { OrbButton, PillarNode, StarOrb } from '../../ui/visual/Orbe'
import { candidatesFor, grokReview, pillarSources, proposeDirection, proposeStrategy, PURPOSE, suggestNorthStars, TONE_LABEL, WHY } from './ia'
import { freshBoceto, useDemo, type Boceto } from './estado'

/**
 * P90-1B · DEMONSTRATION ONLY (demo-p90.html, never built for production). The interactive design of the
 * 90-day sprint, ported from the approved prototype (e8c771b: prototipo/sprint.tsx and the «Plan de 90 días»
 * of prototipo/screens.tsx), with the final refinements of scenes 4 and 5 (refinamiento-90.md) and, after the
 * approval, the screen that puts the next action first («Este mes · Continúa aquí · Explorar»).
 *
 * One screen, one intention, one main decision. Over six INVENTED projects, in memory: nothing is stored,
 * nothing is sent, reloading starts over. The AI proposals and Grok are SIMULATED and always marked. The
 * approval is SIMULATED too and says so wherever it shows: it is not a sprint of ELYUM.
 *
 * Changes from the prototype, all presentation: framer-motion → CSS (ELYUM runs LazyMotion strict); the
 * north star's shared layout between scenes → a soft scale per scene; a task opens its reading card
 * (#/ficha/…), the demonstration's own; «Guardar y salir» → «Salir», because nothing is saved; the
 * prototype's «Contar qué ha cambiado» (an update flow outside this design) is not included.
 */

/** Marks a SIMULATED AI output so it is never read as a decision (demonstration only). */
function AiTag({ who = 'IA' }: { who?: string }) {
  return <span className={`${tag} pl-tag-ia bg-[#ece6fb] tracking-[0.03em] text-[#5634c4]`}>{who === 'Grok' ? 'Simulación · Grok' : 'Sugerencia simulada · IA'}</span>
}


const taskHref = (t: Task) => `#/ficha/${encodeURIComponent(t.id)}`
const mapHref = (id: string) => `#/mapa/${encodeURIComponent(id)}`
const today = () => localToday()
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })

/** No hours until the person answers: 0 is «not asked yet», never an assumed figure. */
const emptySprint = (): Sprint => ({ status: 'borrador', northStar: '', northStarFrom: 'tuya', pillars: [], actions: [], hoursPerWeek: 0 })

function useSprint() {
  const { s, set, ctx } = useDemo()
  const sp = s.sprint ?? emptySprint()
  const b = s.boceto
  const patch = (f: (x: Sprint) => Sprint) => set((st) => ({ ...st, sprint: f(st.sprint ?? emptySprint()) }))
  const draft = (f: (x: Boceto) => Boceto) => set((st) => ({ ...st, boceto: f(st.boceto) }))
  const notify = (notice: string, at: string) => set((st) => ({ ...st, notice, noticeAt: at }))
  return { s, set, ctx, sp, b, patch, draft, notify }
}

/** The demonstration's mark, on every sprint screen: invented projects, simulated help, nothing saved. */
function DemoNote() {
  return (
    <p className="mt-8 text-[15px] leading-[1.5] text-ink-3" data-testid="sprint-demo-note">
      Demostración con proyectos inventados. Las propuestas de la IA y de Grok son simuladas y nada se guarda: al recargar la página empieza de nuevo.
    </p>
  )
}

/** The last thing done, said once, on the screen it leads to. */
export function Notice() {
  const { s } = useDemo()
  if (!s.notice || s.noticeAt !== window.location.hash) return null
  return (
    <p role="status" className="surface-quiet mb-4 rounded-[18px] px-4 py-3 text-[16px] leading-[1.45] text-ink" data-testid="notice">
      {s.notice}
    </p>
  )
}

// ── The sprint's home (#/sprint): the invitation, or the approved plan ──────

export function SprintHome() {
  const { s } = useDemo()
  if (s.sprint?.status === 'aprobado')
    return (
      <Sequence id="sprint-demo:plan" length={0.9}>
        <ActivePlan />
      </Sequence>
    )
  const draft = s.sprint ? s.boceto : null
  return (
    <Sequence id="sprint-demo:invitacion" length={0.7}>
      <Invite draft={draft} />
    </Sequence>
  )
}

function Invite({ draft }: { draft: Boceto | null }) {
  const reveal = useReveal()
  return (
    <div data-testid="plan-empty" data-sprint="demo">
      <div {...reveal(0)}>
        <a href="#/" className="hit pl-back -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[16px] text-ink-3" data-testid="sprint-back">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Proyectos
        </a>
      </div>
      <div {...reveal(0.04, 'mt-2')}>
        <Kicker>Plan de 90 días · 1 dic – 28 feb</Kicker>
      </div>
      <div {...reveal(0.08, 'mt-3')}>
        <H1>¿Qué quieres hacer posible durante los próximos 90 días?</H1>
      </div>
      <p {...reveal(0.2, 'mt-3 text-[17px] leading-[1.5] text-ink-2')}>Lo diseñamos paso a paso, una decisión cada vez. Nada cuenta hasta que lo apruebes.</p>
      <div {...reveal(0.3, 'mt-8')}>
        {draft ? (
          <OrbButton testId="plan-continue" size={104} label="Continuar mi sprint" hint={`Ibas por: ${SCENES[draft.scene - 1]}`} onPress={() => go(sceneHref(draft.scene))} />
        ) : (
          <OrbButton testId="plan-start" size={104} label="Diseñar mi sprint" onPress={() => go(sceneHref(1))} />
        )}
      </div>
      <DemoNote />
    </div>
  )
}

// ── The scene frame (#/sprint/1…5) ──────────────────────────────────────────

export function Scene({ n }: { n: number }) {
  const k = Math.min(5, Math.max(1, n))
  const { s, set, draft } = useSprint()
  const approved = s.sprint?.status === 'aprobado'
  const ready = k === 1 || (s.sprint?.pillars.length ?? 0) > 0
  useEffect(() => {
    if (approved) return
    draft((x) => ({ ...x, scene: k, reached: Math.max(x.reached, k) }))
    // A scene past the first opened directly gets the direction it needs (north star and pillars, no action:
    // actions wait for the hours question), with the person's own words if any.
    if (k >= 2 && !(s.sprint?.pillars.length ?? 0))
      set((st) => {
        const mine = st.boceto.intent.trim()
        const base = proposeDirection(st.data)
        return { ...st, sprint: mine ? { ...base, northStar: mine, northStarFrom: 'tuya' } : base }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k])
  if (approved)
    return (
      <div data-testid="scene-approved">
        <H1>Este sprint ya tiene una aprobación simulada</H1>
        <div className="mt-6">
          <Primary onClick={() => go('#/sprint')}>Ver el plan de 90 días</Primary>
        </div>
      </div>
    )
  if (!ready) return null
  return (
    <Sequence id={`sprint-demo:escena:${k}`} length={1}>
      <div data-testid="scene" data-scene={k} data-sprint="demo">
        <SceneHeader k={k} />
        {k === 1 && <Descubrir />}
        {k === 2 && <EstrellaPolar />}
        {k === 3 && <TresPilares />}
        {k === 4 && <Camino />}
        {k === 5 && <Revisar />}
        <DemoNote />
      </div>
    </Sequence>
  )
}

function SceneHeader({ k }: { k: number }) {
  const { b, notify } = useSprint()
  return (
    <header className="mb-4" data-testid="scene-header">
      <div className="flex items-center justify-between gap-3">
        <a href={k > 1 ? sceneHref(k - 1) : '#/sprint'} className="hit pl-back -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[16px] text-ink-3" data-testid="scene-back" aria-label={k > 1 ? `Volver a ${SCENES[k - 2]}` : 'Volver al plan de 90 días'}>
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Anterior
        </a>
        <button
          type="button"
          className="hit pl-back -mr-2 inline-flex min-h-11 items-center rounded-full px-2 text-[16px] whitespace-nowrap text-ink-3"
          data-testid="scene-save"
          onClick={() => {
            notify('El borrador sigue aquí mientras esta página esté abierta. No se guarda en ningún sitio.', '#/sprint')
            go('#/sprint')
          }}
        >
          Salir
        </button>
      </div>
      {/* Where I am, and every scene already reached one tap away. */}
      <SceneProgress k={k} can={(n) => n <= b.reached} />
      <SceneKicker k={k} />
    </header>
  )
}

// ── 1 · Descubrir ───────────────────────────────────────────────────────────

function Descubrir() {
  const { b, draft, set } = useSprint()
  const reveal = useReveal()
  const mine = b.intent.trim()
  const next = () => {
    set((st) => {
      const base = st.sprint?.pillars.length ? st.sprint : proposeDirection(st.data)
      const words = st.boceto.intent.trim()
      const sprint: Sprint = words
        ? { ...base, northStar: words, northStarFrom: 'tuya' }
        : base.northStarFrom === 'tuya'
          ? { ...base, northStar: suggestNorthStars(st.data)[st.boceto.idea % 3], northStarFrom: 'ia' }
          : base
      return { ...st, sprint }
    })
    go(sceneHref(2))
  }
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
        <label htmlFor="intent" className="sr-only">
          Tu dirección para los próximos 90 días
        </label>
        <textarea id="intent" data-testid="intent" rows={4} className={field} value={b.intent} placeholder="Por ejemplo: que el huerto esté abierto y los vecinos lo cuiden." onChange={(e) => draft((x) => ({ ...x, intent: e.target.value }))} />
        <p className="mt-2 text-[15px] leading-[1.45] text-ink-3">Una frase basta. Si aún no lo tienes claro, te propongo una.</p>
      </div>
      <div {...reveal(0.4, 'mt-5')}>
        <OrbButton testId="scene-next" label={mine ? 'Esta es mi dirección' : 'Proponme una dirección'} hint={mine ? 'Se convierte en tu estrella polar' : 'Una sugerencia simulada de la IA, para editar'} onPress={next} />
      </div>
    </div>
  )
}

// ── 2 · Estrella polar ──────────────────────────────────────────────────────

function EstrellaPolar() {
  const { s, sp, b, patch, draft } = useSprint()
  const ideas = useMemo(() => suggestNorthStars(s.data), [s.data])
  const [editing, setEditing] = useState(false)
  const reveal = useReveal()
  const mine = sp.northStarFrom === 'tuya'
  const other = () => {
    const i = (b.idea + 1) % ideas.length
    draft((x) => ({ ...x, idea: i }))
    patch((x) => ({ ...x, northStar: ideas[i], northStarFrom: 'ia' }))
    setEditing(false)
  }
  return (
    <div data-testid="scene-star">
      <div className="pl-in pl-orb-enter flex justify-center pt-2 pb-5">
        <StarOrb size={124} halo />
      </div>
      <div {...reveal(0.12)}>
        {editing ? (
          <div data-testid="north-star-edit">
            <label htmlFor="north" className="mb-1 block text-[15px] text-ink-3">
              Tu estrella polar
            </label>
            <textarea id="north" rows={4} className={field} value={sp.northStar} onChange={(e) => patch((x) => ({ ...x, northStar: e.target.value, northStarFrom: 'tuya' }))} />
            <div className="mt-2 flex justify-end">
              <button type="button" className={chip} onClick={() => setEditing(false)} data-testid="north-star-done">
                Listo
              </button>
            </div>
          </div>
        ) : (
          <p className="pl-title text-center text-[24px] leading-[1.35] text-balance text-ink" data-testid="north-star">
            {sp.northStar}
          </p>
        )}
        <p className="mt-2 text-center">{mine ? <MineTag /> : <AiTag />}</p>
      </div>
      {!editing && (
        <div {...reveal(0.22, 'mt-3 flex flex-wrap justify-center gap-2')}>
          <button type="button" className={chip} data-testid="north-star-edit-open" onClick={() => setEditing(true)}>
            Editar
          </button>
          <button type="button" className={chip} data-testid="north-star-other" onClick={other}>
            Otra propuesta
          </button>
        </div>
      )}
      <section {...reveal(0.32, 'surface-quiet mt-5 rounded-[22px] px-4 py-4')} data-testid="star-why">
        <h2 className="text-[15px] font-medium text-ink-3">Por qué importa</h2>
        <p className="mt-1 text-[17px] leading-[1.5] text-ink-2">{mine ? 'La has escrito tú. Todo el sprint se ordena para acercarte a ella.' : WHY[b.idea % WHY.length]}</p>
        <h2 className="mt-4 text-[15px] font-medium text-ink-3">
          Cómo sabremos que se ha conseguido
          <AiTag />
        </h2>
        <ul className="mt-1" data-testid="star-signs">
          {sp.pillars.map((p) => (
            <li key={p.id} className="flex gap-2 py-1 text-[17px] leading-[1.45] text-ink-2">
              <span aria-hidden>·</span>
              <span>{p.results.feb}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-[15px] text-ink-3">El 28 de febrero.</p>
      </section>
      <div {...reveal(0.44, 'mt-6')}>
        <OrbButton testId="scene-next" label="Abrir tres caminos" hint="La estrella polar se divide en tres pilares" onPress={() => go(sceneHref(3))} />
      </div>
    </div>
  )
}

// ── 3 · Tres pilares ────────────────────────────────────────────────────────

/** The three ways into an opened pillar, kept apart so that looking never turns into editing by accident. */
type PillarWay = 'explorar' | 'editar' | 'proyectos'

function WayButton({ way, open, onToggle, children }: { way: PillarWay; open: boolean; onToggle: (w: PillarWay) => void; children: ReactNode }) {
  return (
    <button type="button" aria-expanded={open} onClick={() => onToggle(way)} data-testid={`pillar-way-${way}`} className="hit flex min-h-12 w-full items-center justify-between gap-3 py-2.5 text-left">
      <span className="text-[17px] leading-[1.35] font-medium text-ink">{children}</span>
      <svg aria-hidden viewBox="0 0 16 16" className={`size-5 shrink-0 text-ink-3 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}>
        <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}

function TresPilares() {
  const { s, sp, b, patch, draft } = useSprint()
  const [open, setOpen] = useState<string | null>(null)
  const [way, setWay] = useState<PillarWay | null>(null)
  const reveal = useReveal()
  const name = (id: string) => s.data.projects.find((p) => p.id === id)?.name ?? id
  const setPillar = (id: string, f: (p: Sprint['pillars'][number]) => Sprint['pillars'][number]) => patch((x) => ({ ...x, pillars: x.pillars.map((q) => (q.id === id ? { ...f(q), from: 'tuya' } : q)) }))
  const toggle = (id: string) => {
    setOpen(open === id ? null : id)
    setWay(null)
  }
  const selected = open ? sp.pillars.findIndex((p) => p.id === open) : null
  return (
    <div data-testid="scene-pillars">
      <div {...reveal(0)}>
        <H1>Tres caminos hacia tu estrella polar</H1>
      </div>
      <p {...reveal(GAP, 'mt-3 text-[18px] leading-[1.55] text-ink-2')}>
        Cada pilar es una parte de lo que quieres conseguir. Toca uno para ver qué busca y cómo te acerca a ella.
        {sp.pillars.some((p) => p.from === 'ia') && <AiTag />}
      </p>
      <div {...reveal(GAP * 2, 'mt-7')}>
        <Branches names={sp.pillars.map((p) => p.name)} selected={selected} onSelect={(i) => toggle(sp.pillars[i].id)} />
      </div>
      <ol className="mt-6" data-testid="pillar-paths">
        {sp.pillars.map((p, i) => {
          // Before the hours question there are no actions: the projects are the ones the pillar draws from.
          const projects = b.hoursOk ? projectsOfPillar(s.data, sp, p.id) : pillarSources(s.data, p.id)
          const acts = sp.actions.filter((a) => a.pillarId === p.id).length
          const isOpen = open === p.id
          const purpose = b.purposes[p.id] ?? PURPOSE[p.id] ?? ''
          const purposeMine = b.purposes[p.id] !== undefined || p.from === 'tuya'
          const flip = (w: PillarWay) => setWay(way === w ? null : w)
          return (
            <li key={p.id} {...reveal(0.5 + i * GAP, 'border-b border-[var(--line)] last:border-b-0')} data-testid="pillar-path" data-open={isOpen ? 'true' : 'false'}>
              <button type="button" aria-expanded={isOpen} onClick={() => toggle(p.id)} className={`hit flex min-h-14 w-full items-start gap-3 py-4 text-left transition-opacity duration-300 ${open && !isOpen ? 'opacity-60' : ''}`} data-testid="pillar-toggle">
                <span className="pl-mono mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[var(--line)] text-[15px] font-semibold text-ink" aria-hidden>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="pl-title block text-[20px] leading-[1.3] text-ink">{p.name}</span>
                  {!isOpen && <span className="mt-1 line-clamp-2 block text-[16px] leading-[1.5] text-ink-2">{purpose}</span>}
                </span>
                <svg aria-hidden viewBox="0 0 16 16" className={`mt-1 size-5 shrink-0 text-ink-3 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}>
                  <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {isOpen && (
                <Sequence id={`sprint-demo:pilar-abierto:${p.id}`} length={0.6}>
                  <PillarOpen purpose={purpose} purposeMine={purposeMine} connection={p.results.feb} fromAi={p.from === 'ia'}>
                    <div className="mt-6 border-t border-[var(--line)]" data-testid="pillar-ways">
                      <WayButton way="explorar" open={way === 'explorar'} onToggle={flip}>
                        Explorar este pilar
                      </WayButton>
                      {way === 'explorar' && (
                        <div className="pl-in pb-4" data-testid="pillar-explore">
                          <p className="text-[16px] leading-[1.5] text-ink-2">Lo que debería quedar hecho al final de cada mes:</p>
                          <ol className="mt-2 space-y-2">
                            {MONTHS.map((m) => (
                              <li key={m.key} className="flex items-baseline gap-3">
                                <span className="pl-mono w-12 shrink-0 text-[14px] text-ink-3 uppercase">{m.short}</span>
                                <span className="text-[17px] leading-[1.45] text-ink">{p.results[m.key]}</span>
                              </li>
                            ))}
                          </ol>
                          <p className="mt-3 text-[15px] leading-[1.5] text-ink-3" data-testid="pillar-actions-note">
                            {b.hoursOk ? (
                              <>
                                <span className="tabular">{acts}</span> {acts === 1 ? 'acción propuesta' : 'acciones propuestas'}, ordenadas por meses en la escena siguiente.
                              </>
                            ) : (
                              'Todavía no hay acciones. En la escena siguiente te pregunto cuánto tiempo tienes cada semana y solo entonces se proponen y se reparten por meses.'
                            )}
                          </p>
                        </div>
                      )}
                      <div className="border-t border-[var(--line)]">
                        <WayButton way="editar" open={way === 'editar'} onToggle={flip}>
                          Editar nombre y finalidad
                        </WayButton>
                      </div>
                      {way === 'editar' && (
                        <div className="pl-in pb-4" data-testid="pillar-edit">
                          <label className="block">
                            <span className="text-[15px] text-ink-3">Nombre del pilar</span>
                            <input className={`${field} mt-1`} value={p.name} onChange={(e) => setPillar(p.id, (q) => ({ ...q, name: e.target.value }))} data-testid="pillar-name" />
                          </label>
                          <label className="mt-3 block">
                            <span className="text-[15px] text-ink-3">Para qué sirve</span>
                            <textarea rows={3} className={`${field} mt-1`} value={purpose} onChange={(e) => draft((x) => ({ ...x, purposes: { ...x.purposes, [p.id]: e.target.value } }))} />
                          </label>
                        </div>
                      )}
                      <div className="border-t border-[var(--line)]">
                        <WayButton way="proyectos" open={way === 'proyectos'} onToggle={flip}>
                          Ver proyectos relacionados
                        </WayButton>
                      </div>
                      {way === 'proyectos' && (
                        <div className="pl-in pb-4" data-testid="pillar-projects">
                          {projects.length ? (
                            <ul>
                              {projects.map((id) => (
                                <li key={id}>
                                  <a href={mapHref(id)} className="hit flex min-h-11 items-center justify-between gap-3 py-1 text-[17px] text-electric underline decoration-[color-mix(in_srgb,var(--color-electric)_35%,transparent)] underline-offset-4">
                                    {name(id)}
                                    <span className="pl-mono text-[14px] text-ink-3 no-underline">Mapa</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-[16px] leading-[1.5] text-ink-2">De ningún proyecto todavía.</p>
                          )}
                        </div>
                      )}
                    </div>
                  </PillarOpen>
                </Sequence>
              )}
            </li>
          )
        })}
      </ol>
      <p {...reveal(1, 'mt-4 text-[15px] leading-[1.5] text-ink-3')}>En esta demostración la IA simulada propone siempre estos tres caminos, escribas lo que escribas.</p>
      <div {...reveal(0.7, 'mt-8')}>
        <OrbButton
          testId="scene-next"
          label="Ordenar en 90 días"
          hint="Diciembre, enero y febrero"
          onPress={() => {
            // The path always opens on the panorama with December selected.
            draft((x) => ({ ...x, month: 'dic' }))
            go(sceneHref(4))
          }}
        />
      </div>
    </div>
  )
}

/** An opened pillar, first level: what it is for and how it brings the north star closer. Nothing to edit yet. */
function PillarOpen({ purpose, purposeMine, connection, fromAi, children }: { purpose: string; purposeMine: boolean; connection: string; fromAi: boolean; children: ReactNode }) {
  const reveal = useReveal()
  return (
    <div className="pb-5 pl-11" data-testid="pillar-open">
      <p {...reveal(0.05, 'text-[18px] leading-[1.55] text-ink')} data-testid="pillar-purpose">
        {purpose}
        {purposeMine ? <MineTag /> : <AiTag />}
      </p>
      <div {...reveal(0.05 + GAP)} data-testid="pillar-connection">
        <p className="pl-mono mt-5 text-[14px] text-ink-3 uppercase">Hacia tu estrella polar</p>
        <p className="mt-1.5 text-[17px] leading-[1.55] text-ink-2">
          Para el 28 de febrero, este camino debería dejar: <span className="font-semibold text-ink">{connection}</span>.{fromAi && <AiTag />}
        </p>
      </div>
      <div {...reveal(0.05 + GAP * 2)}>{children}</div>
    </div>
  )
}

// ── 4 · Mi camino de 90 días ────────────────────────────────────────────────

const WORK_CHOICES = [
  { value: 'Pendiente', label: 'Sin empezar' },
  { value: 'En curso', label: 'Empezado' },
  { value: 'Ejecutada', label: 'Terminado' },
  { value: 'Descartada', label: 'No se hará' },
]

/**
 * The one fact the plan needs and does not have: weekly availability. Asked ONCE, before any action is
 * proposed or distributed over the months (point 5 of the audit of 5d3b4af): until it is answered there are
 * no actions, no hours per month and no assumed figure. The same hours apply to the three months. Later
 * the person can change it from «Cambiar», never asked again.
 */
function HoursPicker({ onDone }: { onDone?: () => void }) {
  const { s, sp, b, patch, draft, notify } = useSprint()
  const [pending, setPending] = useState<number | null>(null)
  const [other, setOther] = useState(false)
  const [value, setValue] = useState('')
  const edited = sp.actions.some((a) => a.from === 'tuya')
  const here = window.location.hash
  const done = () => {
    setPending(null)
    setOther(false)
    onDone?.()
  }
  const first = !b.hoursOk
  const reshape = (h: number) => {
    patch((x) => ({ ...proposeStrategy(s.data, h), northStar: x.northStar, northStarFrom: x.northStarFrom, pillars: x.pillars }))
    draft((x) => ({ ...x, hoursOk: true, month: 'dic' }))
    notify(first ? `Con ${h} h por semana, la IA simulada propone las acciones y las reparte en los tres meses. Revísalas mes a mes.` : `Recalculado con ${h} h por semana en los tres meses.`, here)
    done()
  }
  const answer = (h: number) => {
    if (first) reshape(h)
    else if (h === sp.hoursPerWeek) {
      draft((x) => ({ ...x, hoursOk: true }))
      notify(`Confirmado: ${h} h por semana.`, here)
      done()
    } else if (edited) setPending(h)
    else reshape(h)
  }
  const typed = Number(value.replace(',', '.'))
  const valid = Number.isFinite(typed) && typed >= 1 && typed <= 60
  return (
    <section className="surface mt-4 rounded-[22px] px-4 py-4" data-testid="hours-question">
      <p className="text-[17px] leading-[1.45] text-ink">¿Cuánto tiempo quieres dedicar a estos proyectos cada semana?</p>
      <p className="mt-1 text-[15px] leading-[1.45] text-ink-3">
        {first ? 'Te lo pregunto una sola vez, antes de proponer acciones: con tu respuesta se reparten en diciembre, enero y febrero.' : 'Se aplica igual a diciembre, enero y febrero.'}
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[3, 6, 10].map((h) => (
          <button key={h} type="button" aria-pressed={b.hoursOk && h === sp.hoursPerWeek} className={`${chip} ${b.hoursOk && h === sp.hoursPerWeek ? 'ring-2 ring-[var(--color-electric)]' : ''}`} onClick={() => answer(h)} data-testid="hours-choice">
            {h} h
          </button>
        ))}
      </div>
      {!other ? (
        <button type="button" className={`${chip} mt-2 w-full`} onClick={() => setOther(true)} data-testid="hours-other">
          Otra cantidad
        </button>
      ) : (
        <form
          className="mt-2 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) answer(Math.round(typed * 2) / 2)
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="block text-[15px] text-ink-3">Horas por semana</span>
            <input autoFocus inputMode="decimal" className={`${field} mt-1`} value={value} onChange={(e) => setValue(e.target.value)} data-testid="hours-other-input" aria-describedby="hours-other-help" />
          </label>
          <button type="submit" disabled={!valid} className={`${chip} shrink-0 disabled:opacity-45`} data-testid="hours-other-use">
            Usar
          </button>
        </form>
      )}
      {other && (
        <p id="hours-other-help" className="mt-1 text-[14px] text-ink-3">
          Entre 1 y 60 h.
        </p>
      )}
      {pending !== null && (
        <div className="mt-3" data-testid="hours-reshape">
          <p className="text-[16px] leading-[1.45] text-ink-2">Con {pending} h cambian las acciones propuestas de los tres meses y se pierden tus cambios en ellas.</p>
          <div className="mt-2 flex flex-col gap-2">
            <Secondary onClick={() => reshape(pending)}>Ajustar las acciones a {pending} h</Secondary>
            <button
              type="button"
              className="hit min-h-11 text-[16px] text-ink-2 underline underline-offset-4"
              onClick={() => {
                patch((x) => ({ ...x, hoursPerWeek: pending }))
                draft((x) => ({ ...x, hoursOk: true }))
                done()
              }}
            >
              Mantener mis acciones
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** The availability, said once: an assumption until answered, then the person's figure. */
function HoursLine({ review, onChange }: { review: Review; onChange: () => void }) {
  const { sp } = useSprint()
  const unest = review.loads.reduce((a, l) => a + l.unestimated, 0)
  return (
    <p className="mt-3 text-[16px] leading-[1.5] text-ink-2" data-testid="hours-line" data-assumed="false">
      {`Con ${sp.hoursPerWeek} h por semana, las mismas en los tres meses.`}
      {unest > 0 && ` ${unest === 1 ? 'Una acción no tiene' : `${unest} acciones no tienen`} estimación: no la cuento.`}
      <LocalTag />{' '}
      <button type="button" className="hit inline-flex min-h-11 items-center text-[16px] text-electric underline underline-offset-4" onClick={onChange} data-testid="hours-change">
        Cambiar
      </button>
    </p>
  )
}

const WAY_STATE: Record<string, string> = {
  pendiente: 'sin confirmar',
  'por-verificar': 'por comprobar',
  'no-cumplido': 'marcada como no cumplida',
  cumplido: 'confirmada',
}

/**
 * Something outside the sprint that a planned action needs (F10-01). A mandatory task says so. An «alguna»
 * shows its WHOLE group as written: every way out, tasks and conditions, with its state. A task there is
 * one way and never presented as indispensable; confirming a condition of the group is enough, and in this
 * demonstration that can be tried in memory. Nothing is ever added to the sprint on its own.
 */
function OutsideRow({ dep }: { dep: OutsideDep }) {
  const { s, set, ctx, patch, draft } = useSprint()
  const month = MONTHS.find((m) => m.key === dep.month)!.label.toLowerCase()
  const include = (t: Task) => patch((x) => ({ ...x, actions: [...x.actions, { id: `${dep.pillarId}-${t.id}`, pillarId: dep.pillarId, taskId: t.id, month: dep.month, from: 'tuya' }] }))
  const keep = (on: boolean) => draft((x) => ({ ...x, dismissed: on ? [...x.dismissed, dep.key] : x.dismissed.filter((k) => k !== dep.key) }))
  const here = window.location.hash
  const confirm = (index: number, literal: string) =>
    set((st) => ({
      ...st,
      data: setCondition(st.data, dep.forTask.id, dep.requirementId!, index, 'cumplida', ctx()),
      notice: `Confirmada «${literal}» solo en la memoria de esta demostración. «${dep.forTask.title}» ya no espera a ninguna tarea por ese requisito.`,
      noticeAt: here,
    }))
  const taskState = (t: Task) => {
    const why = needs(s.data, t)
    const k = kindOf(stageOfTask(s.data, t))
    return `${STAGE_LABEL[stageOfTask(s.data, t)]}.${why ? ` ${why}` : ''}${k !== 'ejecutable' ? ' Incluirla no la desbloquea.' : ''}`
  }
  const alt = dep.mode === 'alguna'
  return (
    <div className="pl-outside mt-2 rounded-[18px] border border-[rgba(135,82,0,0.28)] bg-[#fbf3e4] px-3 py-3" data-testid="outside-dep" data-mode={dep.mode}>
      <p className="text-[16px] leading-[1.45] text-ink">
        {alt ? <>Le basta con una de estas vías, y ninguna está en el sprint ni se ha cumplido:</> : <>Necesita «{dep.tasks[0].title}», que no está en el sprint.</>}
      </p>
      <p className="pl-warn mt-1 text-[15px] font-medium text-[#5f3a00]" data-testid="outside-mode">
        {alt ? 'Alternativas: basta con una' : 'Requisito obligatorio'}
      </p>
      {alt ? (
        <ul className="mt-1" data-testid="outside-ways">
          {dep.options.map((o, i) => (
            <li key={i} className="border-t border-[rgba(135,82,0,0.16)] py-2 first:border-t-0" data-testid="outside-way" data-kind={o.kind} data-state={o.state}>
              {o.kind === 'tarea' ? (
                <>
                  <p className="text-[15px] leading-[1.45] text-ink-2">
                    <span className="font-medium text-ink">Terminar «{o.task.title}»</span>
                    {o.state === 'no-cumplido' ? ': se descartó, ya no es una vía.' : `: ${taskState(o.task)}`}
                  </p>
                  {!dep.kept && o.state !== 'no-cumplido' && o.state !== 'cumplido' && !o.inPlan && (
                    <button type="button" className={`${chip} mt-1`} data-testid="prereq-add" onClick={() => include(o.task)}>
                      Incluir «{o.task.title}» en {month}
                    </button>
                  )}
                </>
              ) : o.kind === 'condicion' ? (
                <>
                  <p className="text-[15px] leading-[1.45] text-ink-2">
                    <span className="font-medium text-ink">Que se confirme «{o.literal}»</span>: {WAY_STATE[o.state]}.{o.state !== 'no-cumplido' && ' No es una tarea: basta con confirmarlo.'}
                  </p>
                  {o.state !== 'no-cumplido' && o.state !== 'cumplido' && dep.requirementId && (
                    <button type="button" className={`${chip} mt-1`} data-testid="condition-confirm" onClick={() => confirm(o.index, o.literal)}>
                      Confirmar «{o.literal}» (solo en esta demostración)
                    </button>
                  )}
                </>
              ) : (
                <p className="text-[15px] leading-[1.45] text-ink-2">
                  <span className="font-medium text-ink">«{o.id}»</span>: no existe en este proyecto.
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[15px] leading-[1.45] text-ink-2">{taskState(dep.tasks[0])}</p>
      )}
      {dep.literal && (
        <p className="mt-1 text-[14px] leading-[1.45] text-ink-3" data-testid="outside-literal">
          Como está escrito: «{dep.literal}»
        </p>
      )}
      {dep.kept ? (
        <p className="mt-2 text-[15px] leading-[1.45] text-ink-2" data-testid="outside-kept">
          La mantienes fuera: queda como reserva aceptada.{' '}
          <button type="button" className="hit inline-flex min-h-11 items-center text-electric underline underline-offset-4" onClick={() => keep(false)}>
            Deshacer
          </button>
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {!alt && (
            <button type="button" className={chip} data-testid="prereq-add" onClick={() => include(dep.tasks[0])}>
              Incluirla en {month}
            </button>
          )}
          <button type="button" className="hit min-h-11 px-2 text-[16px] text-ink-2 underline underline-offset-4" data-testid="prereq-keep" onClick={() => keep(true)}>
            {alt ? 'Dejarlo fuera' : 'Mantenerla fuera'}
          </button>
        </div>
      )}
    </div>
  )
}

/** One expected result, opened: its actions, what each one needs, and what waits outside the sprint. */
function ResultDetail({ review, month, pillarId }: { review: Review; month: Month; pillarId: string }) {
  const { s, sp } = useSprint()
  const i = sp.pillars.findIndex((p) => p.id === pillarId)
  const items = review.check.months.find((m) => m.month === month)!.results.find((r) => r.pillarId === pillarId)?.items ?? []
  return (
    <div data-testid="result-detail">
      <p className="text-[15px] text-ink-3">
        Pilar {i + 1} · {sp.pillars[i].name}
      </p>
      {!items.length && <p className="pl-warn mt-2 text-[16px] leading-[1.45] text-[#5f3a00]">Falta planificarlo: no hay ninguna acción para este resultado. Añádela en «Ver acciones del mes».</p>}
      {items.map((it) => {
        const why = it.kind === 'terminada' ? undefined : needs(s.data, it.task)
        return (
          <div key={it.action.id} className="border-b border-[var(--line)] py-3 last:border-b-0" data-testid="result-action">
            <a href={taskHref(it.task)} className={`hit flex min-h-11 items-center text-[17px] leading-[1.4] ${it.kind === 'terminada' ? 'text-ink-4 line-through' : 'text-ink'}`} data-testid="result-action-open">
              {it.task.title}
            </a>
            <div className="mt-1">
              <KindTag kind={it.kind} label={KIND_LABEL[it.kind]} />
            </div>
            {why && <p className="mt-1 text-[15px] leading-[1.45] text-ink-2">{why}</p>}
            {review.outside
              .filter((o) => o.forTask.id === it.task.id)
              .map((o) => (
                <OutsideRow key={o.key} dep={o} />
              ))}
          </div>
        )
      })}
    </div>
  )
}

const useReview = () => {
  const { s, sp, b } = useSprint()
  return reviewPlan(s.data, sp, { hoursOk: b.hoursOk, kept: b.dismissed })
}

/** Scene 4 before the hours are known: only the question. No months, no hours, no actions yet. */
function AskHours() {
  const reveal = useReveal()
  return (
    <div data-testid="scene-path" data-hours="pending">
      <div {...reveal(0)}>
        <H1>Antes de ordenar los 90 días</H1>
      </div>
      <p {...reveal(GAP, 'mt-3 text-[18px] leading-[1.55] text-ink-2')}>Para proponer acciones y repartirlas por meses necesito saber cuánto tiempo tienes. Sin esa cifra no calculo nada.</p>
      <div {...reveal(GAP * 2)}>
        <HoursPicker />
      </div>
    </div>
  )
}

function Camino() {
  const { b } = useSprint()
  return b.hoursOk ? <CaminoMeses /> : <AskHours />
}

function CaminoMeses() {
  const { set, ctx, sp, b, draft } = useSprint()
  const reveal = useReveal()
  const review = useReview()
  const month = b.month
  const label = MONTHS.find((m) => m.key === month)!.label
  const mc = review.check.months.find((m) => m.month === month)!
  const count = mc.results.reduce((a, r) => a + r.items.length, 0)
  const [changing, setChanging] = useState(false)
  const here = window.location.hash
  return (
    <div data-testid="scene-path">
      {/* First the panorama: the three months, December selected, each with its work and hours. */}
      <Timeline month={month} onPick={(m) => draft((x) => ({ ...x, month: m }))} loads={review.loads} />
      <div {...reveal(0.3)}>
        <HoursLine review={review} onChange={() => setChanging(true)} />
      </div>
      {changing && (
        <div {...reveal(0.36)}>
          <HoursPicker onDone={() => setChanging(false)} />
        </div>
      )}

      {/* The month: its three results, each one opens on its own. */}
      <section className="mt-5" data-testid="month-results" aria-live="polite">
        <h2 {...reveal(0.42, 'text-[15px] font-medium text-ink-3')}>
          Al final de {label.toLowerCase()}
          <AiTag />
        </h2>
        <div {...reveal(0.48, 'mt-1')}>
          {sp.pillars.map((p, i) => (
            <More
              key={`${month}-${p.id}`}
              id={`sprint-demo:camino:${month}:${p.id}`}
              testId="month-result"
              lead={
                <span className="self-start">
                  <PillarNode i={i} size={32} />
                </span>
              }
              title={<span className="pl-title block text-[20px] leading-[1.3]">{p.results[month]}</span>}
            >
              <ResultDetail review={review} month={month} pillarId={p.id} />
            </More>
          ))}
        </div>
        {/* One orientation for the month, instead of the same warning under every result. */}
        <p {...reveal(0.6, 'mt-3 border-l-2 border-[color-mix(in_srgb,var(--color-electric)_40%,transparent)] pl-3 text-[16px] leading-[1.5] text-ink-2')} data-testid="month-orientation">
          {monthOrientation(review, month, sp.pillars.length)}
        </p>
      </section>

      <section {...reveal(0.66, 'mt-3')}>
        <More key={month} id={`sprint-demo:camino:${month}`} title="Ver acciones del mes" count={count} hint="Cambiar de mes, quitar, añadir o aclarar" testId="month-actions">
          {sp.pillars.map((p) => {
            const items = mc.results.find((r) => r.pillarId === p.id)?.items ?? []
            return (
              <div key={p.id} className="mt-3 first:mt-0" data-testid="month-pillar">
                <p className="text-[15px] font-medium text-ink-3">{p.name}</p>
                {items.map((it) => (
                  <ActionRow key={it.action.id} it={it} onClarify={(t, v) => set((st) => ({ ...st, data: changeStatus(st.data, t.id, v, ctx()), notice: 'Anotado solo en esta tarea, en la memoria de esta demostración.', noticeAt: here }))} />
                ))}
                {!items.length && <p className="pl-warn py-2 text-[16px] text-[#5f3a00]">Sin acciones este mes</p>}
                <AddAction pillarId={p.id} month={month} />
              </div>
            )
          })}
        </More>
      </section>

      <div {...reveal(0.5, 'mt-5')}>
        <OrbButton testId="scene-next" label="Revisar mi sprint" hint="Una síntesis antes de aprobar" onPress={() => go(sceneHref(5))} />
      </div>
    </div>
  )
}

const stageOfTask = (data: Parameters<typeof needs>[0], t: Task) => stageOf(data, t)

function ActionRow({ it, onClarify }: { it: PlannedItem; onClarify: (t: Task, value: string) => void }) {
  const { s, patch } = useSprint()
  const [ask, setAsk] = useState(false)
  const project = s.data.projects.find((p) => p.id === it.task.projectId)?.name
  const unclear = stageOfTask(s.data, it.task) === 'por-clasificar'
  return (
    <div className="border-b border-[var(--line)] py-3 last:border-b-0" data-testid="path-action">
      <a href={taskHref(it.task)} className={`hit flex min-h-11 items-center text-[17px] leading-[1.4] ${it.kind === 'terminada' ? 'text-ink-4 line-through' : 'text-ink'}`}>
        {it.task.title}
      </a>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <KindTag kind={it.kind} label={KIND_LABEL[it.kind]} />
        <span className="text-[15px] text-ink-3">{project}</span>
      </div>
      {unclear && (
        <div className="mt-2" data-testid="clarify">
          {!ask ? (
            <button type="button" className="hit inline-flex min-h-11 items-center text-left text-[16px] text-electric underline underline-offset-4" onClick={() => setAsk(true)} data-testid="clarify-open">
              Su estado está por aclarar · ¿en qué punto está?
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {WORK_CHOICES.map((c) => (
                <button key={c.value} type="button" className={chip} onClick={() => onClarify(it.task, c.value)} data-testid="clarify-choice">
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Mes de esta acción">
        {MONTHS.map((m) => {
          const on = m.key === it.action.month
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={on}
              aria-label={`Mover a ${m.label.toLowerCase()}`}
              onClick={() => !on && patch((x) => ({ ...x, actions: x.actions.map((a) => (a.id === it.action.id ? { ...a, month: m.key, from: 'tuya' } : a)) }))}
              className={`hit pl-chip-month inline-flex min-h-11 min-w-12 items-center justify-center rounded-full px-3 text-[15px] ${on ? 'bg-[var(--color-pearl)] font-semibold text-ink shadow-[0_1px_3px_rgba(8,26,50,0.16),0_0_0_1px_rgba(120,128,156,0.2)]' : 'text-ink-3'}`}
              data-testid="action-month"
            >
              {m.short}
            </button>
          )
        })}
        <button type="button" className="hit ml-auto inline-flex min-h-11 items-center px-2 text-[15px] text-ink-3 underline underline-offset-4" onClick={() => patch((x) => ({ ...x, actions: x.actions.filter((a) => a.id !== it.action.id) }))} data-testid="action-remove">
          Quitar
        </button>
      </div>
    </div>
  )
}

function AddAction({ pillarId, month }: { pillarId: string; month: Month }) {
  const { s, sp, patch } = useSprint()
  const [open, setOpen] = useState(false)
  const ideas = open ? candidatesFor(s.data, sp, pillarId, 3) : []
  const project = (t: Task) => s.data.projects.find((p) => p.id === t.projectId)?.name
  return (
    <div className="mt-1">
      <button type="button" aria-expanded={open} className="hit inline-flex min-h-11 items-center text-[16px] text-electric underline underline-offset-4" onClick={() => setOpen(!open)} data-testid="action-add-open">
        {open ? 'Cerrar sugerencias' : 'Añadir una acción'}
      </button>
      {open && (
        <div className="mt-1" data-testid="action-add">
          <p className="text-[15px] text-ink-3">
            Podrías añadir
            <AiTag />
          </p>
          {ideas.map((t) => (
            <button key={t.id} type="button" className="hit flex min-h-11 w-full items-start gap-2 py-2 text-left" onClick={() => patch((x) => ({ ...x, actions: [...x.actions, { id: `${pillarId}-${t.id}`, pillarId, taskId: t.id, month, from: 'tuya' }] }))} data-testid="action-add-item">
              <span className="text-[18px] leading-[1.2] font-medium text-electric" aria-hidden>
                +
              </span>
              <span className="text-[16px] leading-[1.45] text-ink-2">
                {t.title} <span className="text-ink-3">· {project(t)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── 5 · Revisar y aprobar ───────────────────────────────────────────────────

/** Which category of the review is open: one at a time, remembered while the page is open. */
let openCategory: Category['id'] | null = null

const actionsText = (n: number) => (n === 1 ? '1 acción' : `${n} acciones`)

function CategoryBody({ c, review, toMonth }: { c: Category; review: Review; toMonth: (m: Month) => void }) {
  const { set, ctx, sp } = useSprint()
  const [asking, setAsking] = useState<string | null>(null)
  const label = (k: Month) => MONTHS.find((x) => x.key === k)!.label
  const pillar = (id?: string) => sp.pillars.find((p) => p.id === id)
  const byMonth = <T extends { month: Month }>(xs: T[]) => MONTHS.map((m) => ({ month: m.key, items: xs.filter((x) => x.month === m.key) })).filter((g) => g.items.length)
  const taskLink = (t: Task) => (
    <a href={taskHref(t)} className="hit flex min-h-11 items-center text-[17px] leading-[1.4] text-ink underline decoration-[var(--line)] underline-offset-4">
      {t.title}
    </a>
  )
  const monthHead = (m: Month) => <p className="mt-4 text-[15px] font-medium text-ink-3 first:mt-3">{label(m)}</p>

  if (c.id === 'plan')
    return (
      <>
        <Explain
          what={
            <span className="block">
              {review.gaps.map((g, i) => {
                const l = review.loads.find((x) => x.month === g.month)!
                const p = pillar(g.pillarId)
                return (
                  <span key={i} className="block" data-testid="gap">
                    {g.kind === 'sobrecarga'
                      ? `${label(g.month)}: ${hours(l.known)} de trabajo estimado para ${hours(l.capacity)} disponibles.`
                      : g.kind === 'sin-acciones'
                        ? `${label(g.month)}: «${p?.results[g.month]}» no tiene ninguna acción.`
                        : `${label(g.month)}: todas las acciones de «${p?.results[g.month]}» están bloqueadas.`}
                  </span>
                )
              })}
            </span>
          }
          why="Tal como está, ese resultado no se alcanzará en su mes."
          decide="Corregirlo en el mes: mover o quitar acciones, añadir una o cambiar tu disponibilidad. También puedes aprobar aceptándolo."
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {[...new Set(review.gaps.map((g) => g.month))].map((m) => (
            <button key={m} type="button" className={chip} onClick={() => toMonth(m)} data-testid="fix-month">
              Corregir {label(m).toLowerCase()}
            </button>
          ))}
        </div>
      </>
    )

  if (c.id === 'fuera' || c.id === 'alternativas') {
    const alt = c.id === 'alternativas'
    const deps = review.outside.filter((o) => o.mode === (alt ? 'alguna' : 'todas'))
    const n = affectedActions(deps)
    const tasksOutside = new Set(deps.flatMap((o) => o.tasks.map((t) => t.id))).size
    const who = n === 1 ? 'Una acción del sprint' : `${n} acciones del sprint`
    return (
      <>
        <Explain
          what={
            alt
              ? `${who} ${n === 1 ? 'tiene' : 'tienen'} ${deps.length === 1 ? 'un requisito' : `${deps.length} requisitos`} con varias vías, y ninguna está en el sprint ni se ha cumplido. Basta con una vía en cada requisito: terminar una tarea o confirmar una condición.`
              : `${who} ${n === 1 ? 'depende' : 'dependen'} de tareas que no están en el sprint y sin las que no pueden avanzar: ${recordsText(deps.length, n)}, sobre ${tasksOutside === 1 ? 'una tarea' : `${tasksOutside} tareas distintas`} fuera del sprint.`
          }
          why={alt ? 'Ninguna de esas tareas es imprescindible por sí sola: si se confirma una condición del grupo, la acción ya no espera a la tarea.' : 'Esas acciones no podrán empezar mientras lo que necesitan no se termine. Nada se añade solo al sprint.'}
          decide={alt ? 'Elegir una vía: incluir una de las tareas o confirmar la condición. También puedes dejarlo fuera y aceptarlo como reserva.' : 'Incluir la tarea en el mes de la acción, o mantenerla fuera y aceptar que esa acción quizá no llegue.'}
        />
        {byMonth(deps).map((g) => (
          <div key={g.month}>
            {monthHead(g.month)}
            {g.items.map((o) => (
              <div key={o.key} className="mt-2" data-testid="outside-item">
                {taskLink(o.forTask)}
                <OutsideRow dep={o} />
              </div>
            ))}
          </div>
        ))}
      </>
    )
  }

  if (c.id === 'decisiones') {
    const has = (k: string) => review.decisions.filter((d) => d.causes.some((x) => x.kind === k)).length
    const kinds = [
      has('comprobar') && `${actionsText(has('comprobar'))} con una condición sin comprobar`,
      has('visto-bueno') && `${actionsText(has('visto-bueno'))} esperando tu visto bueno`,
      has('no-cumplido') && `${actionsText(has('no-cumplido'))} con una condición que marcaste como no cumplida`,
      has('descartada') && `${actionsText(has('descartada'))} que dependía de algo descartado`,
    ].filter(Boolean) as string[]
    const dec = review.decisions.filter((d) => d.month === 'dic').length
    return (
      <>
        <Explain
          what={`${kinds.join('; ')}.`}
          why={`Mientras no lo confirmes, esas acciones no cuentan como listas para empezar.${dec ? ` En diciembre son ${dec}.` : ''}`}
          decide="Confirmar en cada tarea si la condición se cumple o no. También puedes aprobar ya y dedicar a esto el principio de cada mes."
        />
        {byMonth(review.decisions).map((g) => (
          <div key={g.month}>
            {monthHead(g.month)}
            {g.items.map((d) => (
              <div key={d.task.id} className="border-b border-[var(--line)] py-2.5 last:border-b-0" data-testid="decision-item">
                {taskLink(d.task)}
                <p className="mt-0.5 text-[15px] leading-[1.45] text-ink-2">{needText(d)}</p>
              </div>
            ))}
          </div>
        ))}
      </>
    )
  }

  // estados
  const example = review.unclear[0]?.causes[0]
  const here = window.location.hash
  return (
    <>
      <Explain
        what={`${review.unclear.length === 1 ? 'Una acción tiene' : `${review.unclear.length} acciones tienen`} en el dossier un estado que no está claro${example?.kind === 'estado' ? `, como «${example.literal}»` : ''}.`}
        why="El sprint no las da por empezadas ni por terminadas. Si alguna ya está hecha, el plan cuenta trabajo de más."
        decide="Decir en qué punto está cada una. Tu respuesta cambia solo esa tarea."
      />
      {byMonth(review.unclear).map((g) => (
        <div key={g.month}>
          {monthHead(g.month)}
          {g.items.map((d) => (
            <div key={d.task.id} className="border-b border-[var(--line)] py-2.5 last:border-b-0" data-testid="unclear-item">
              {taskLink(d.task)}
              <p className="mt-0.5 text-[15px] leading-[1.45] text-ink-2">{needText(d)}</p>
              {asking !== d.task.id ? (
                <button type="button" className="hit inline-flex min-h-11 items-center text-[16px] text-electric underline underline-offset-4" onClick={() => setAsking(d.task.id)} data-testid="clarify-open">
                  ¿En qué punto está?
                </button>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {WORK_CHOICES.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      className={chip}
                      data-testid="clarify-choice"
                      onClick={() => {
                        set((st) => ({ ...st, data: changeStatus(st.data, d.task.id, w.value, ctx()), notice: 'Anotado solo en esta tarea, en la memoria de esta demostración.', noticeAt: here }))
                        setAsking(null)
                      }}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

function Revisar() {
  const { b } = useSprint()
  if (!b.hoursOk)
    return (
      <div data-testid="scene-review" data-hours="pending">
        <H1>Todavía no hay nada que revisar</H1>
        <p className="mt-3 text-[18px] leading-[1.55] text-ink-2">Las acciones y su reparto por meses se proponen cuando me dices cuánto tiempo tienes cada semana.</p>
        <div className="mt-6">
          <Primary testId="review-ask-hours" onClick={() => go(sceneHref(4))}>
            Responder cuánto tiempo tengo
          </Primary>
        </div>
      </div>
    )
  return <RevisarPlan />
}

function RevisarPlan() {
  const { set, sp, draft } = useSprint()
  const reveal = useReveal()
  const review = useReview()
  const cats = categoriesOf(review)
  const [open, setOpen] = useState<Category['id'] | null>(() => (cats.some((c) => c.id === openCategory) ? openCategory : null))
  // «Resultados por mes»: always one month shown, December first.
  const [shown, setShown] = useState<Month>('dic')
  const [confirming, setConfirming] = useState(false)
  const toggle = (id: Category['id']) => {
    const next = open === id ? null : id
    openCategory = next
    setOpen(next)
  }
  const toMonth = (m: Month) => {
    draft((x) => ({ ...x, month: m }))
    go(sceneHref(4))
  }
  const fix = cats.filter((c) => c.severity === 'corregir')
  const count = (c: Category) =>
    c.id === 'horas' ? `${sp.hoursPerWeek} h sin confirmar` : c.id === 'plan' ? (c.count === 1 ? '1 punto' : `${c.count} puntos`) : c.id === 'fuera' ? recordsText(c.count, c.actions ?? 0) : c.id === 'alternativas' ? recordsText(c.count, c.actions ?? 0, 'requisito') : actionsText(c.count)
  return (
    <div data-testid="scene-review">
      <div {...reveal(0)}>
        <H1>Tu estrategia está preparada</H1>
      </div>

      <div {...reveal(0.1, 'mt-5 flex items-center gap-4')}>
        <StarOrb size={52} />
        <p className="min-w-0 flex-1 text-[19px] leading-[1.45] font-medium text-ink" data-testid="summary-star">
          {sp.northStar}
        </p>
      </div>

      {/* The three pillars, compact, each with where it leads by the end of February. */}
      <ol {...reveal(0.2, 'mt-4')} data-testid="summary-pillars">
        {sp.pillars.map((p, i) => (
          <li key={p.id} className="flex gap-3 border-b border-[var(--line)] py-2.5 last:border-b-0">
            <PillarNode i={i} size={28} />
            <div className="min-w-0">
              <p className="text-[18px] leading-[1.3] font-medium text-ink">{p.name}</p>
              <p className="mt-0.5 text-[15px] leading-[1.45] text-ink-2">Al final: {p.results.feb}</p>
            </div>
          </li>
        ))}
      </ol>

      {/* Resultados por mes: pick a month, see what each pillar should leave by its end, with its work and hours. */}
      <section {...reveal(0.3, 'mt-5')} data-testid="summary-by-month">
        <h2 className="text-[15px] font-medium text-ink-3" id="summary-by-month-title">
          Resultados por mes
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-labelledby="summary-by-month-title" data-testid="summary-months">
          {review.loads.map((l) => {
            const on = shown === l.month
            return (
              <button key={l.month} type="button" aria-pressed={on} onClick={() => setShown(l.month)} className={`hit surface-quiet flex min-h-14 flex-col items-center justify-center rounded-[16px] px-1 py-2 ${on ? 'ring-2 ring-[var(--color-electric)]' : ''}`} data-testid="summary-month" data-month={l.month}>
                <span className="text-[15px] font-semibold text-ink">{MONTHS.find((x) => x.key === l.month)!.short}</span>
                <span className={`tabular text-[15px] ${l.known > l.capacity ? 'pl-warn text-[#5f3a00]' : 'text-ink-2'}`}>{hours(l.known)}</span>
                <span className="tabular text-[14px] text-ink-3">de {hours(l.capacity)}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-[15px] font-medium text-ink" data-testid="summary-month-label">
          Al final de {MONTHS.find((x) => x.key === shown)!.label.toLowerCase()}
        </p>
        <ol className="mt-1" data-testid="summary-month-results" data-month={shown}>
          {sp.pillars.map((p, i) => {
            const n = review.check.months.find((m) => m.month === shown)!.results.find((r) => r.pillarId === p.id)?.items.length ?? 0
            return (
              <li key={p.id} className="flex items-start gap-2.5 py-1.5">
                <span className="pl-node grid size-6 shrink-0 place-items-center text-[14px] font-semibold text-[#2c3350]" aria-hidden>
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[17px] leading-[1.4] text-ink">{p.results[shown]}</span>
                  <span className={`block text-[14px] ${n ? 'text-ink-3' : 'pl-warn text-[#5f3a00]'}`}>{n ? actionsText(n) : 'Sin acciones'}</span>
                </span>
              </li>
            )
          })}
        </ol>
        <p className="mt-1 text-[14px] text-ink-3">Trabajo estimado y horas de cada mes, con tus {sp.hoursPerWeek} h por semana.</p>
      </section>

      {/* One review, by kind of problem. Each category opens on its own; nothing is hidden or dropped. */}
      <section {...reveal(0.42, 'mt-6')} data-testid="review">
        <h2 className="pl-title text-[22px] leading-[1.3] text-ink">Qué conviene revisar antes de comenzar</h2>
        {cats.length ? (
          <>
            <p className="mt-1 text-[16px] leading-[1.45] text-ink-3">{cats.length === 1 ? 'Un tema. Ábrelo para ver qué hacer.' : `${cats.length} temas. Ábrelos de uno en uno.`}</p>
            <div className="mt-2">
              {cats.map((c) => (
                <div key={c.id} className="border-b border-[var(--line)] last:border-b-0" data-testid="review-category" data-kind={c.id} data-severity={c.severity}>
                  <button type="button" aria-expanded={open === c.id} onClick={() => toggle(c.id)} className="hit flex min-h-14 w-full items-center gap-3 py-3 text-left" data-testid="review-category-open">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] leading-[1.35] font-medium text-ink">{c.title}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <SeverityTag s={c.severity} />
                        <span className="text-[15px] text-ink-3">{count(c)}</span>
                      </span>
                    </span>
                    <svg aria-hidden viewBox="0 0 16 16" className={`size-5 shrink-0 text-ink-3 transition-transform duration-200 ${open === c.id ? 'rotate-90' : ''}`}>
                      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  {open === c.id && (
                    <div className="pl-open pb-4" data-testid="review-category-body">
                      <CategoryBody c={c} review={review} toMonth={toMonth} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="pl-ok mt-2 text-[17px] leading-[1.45] text-[#094d33]" data-testid="reserves-none">
            Nada pendiente: disponibilidad confirmada, cada resultado con acciones y nada esperando fuera del sprint.
          </p>
        )}
      </section>

      {/* The approval is explicit and says which pending reserves it accepts. Here it is simulated, said before pressing. */}
      <section {...reveal(0.5, 'mt-6')} data-testid="approval">
        {!confirming ? (
          <>
            <p className="surface-quiet mb-3 rounded-[18px] px-4 py-2.5 text-[15px] leading-[1.45] text-ink-2" data-testid="approve-simulated-before">
              <span className="font-medium text-ink">Aprobación simulada.</span> En esta demostración aprobar no crea ningún sprint en ELYUM, no guarda nada y desaparece al recargar.
            </p>
            <Primary testId="approve-start" onClick={() => setConfirming(true)}>
              Aprobar mi sprint (simulado)
            </Primary>
          </>
        ) : (
          <div className="surface rounded-[22px] px-4 py-4" data-testid="approve-confirm">
            {cats.length ? (
              <>
                <p className="text-[17px] leading-[1.5] text-ink">Al aprobar, aceptas {cats.length === 1 ? 'esta reserva pendiente' : `estas ${cats.length} reservas pendientes`}:</p>
                <ul className="mt-2" data-testid="approve-reserves">
                  {cats.map((c) => (
                    <li key={c.id} className="border-b border-[var(--line)] py-2 last:border-b-0" data-testid="approve-reserve">
                      <p className="text-[16px] leading-[1.4] text-ink">{c.title}</p>
                      <div className="mt-1">
                        <SeverityTag s={c.severity} />
                      </div>
                    </li>
                  ))}
                </ul>
                {fix.length > 0 && (
                  <p className="pl-bad mt-2 text-[16px] leading-[1.45] text-[#7f1d1d]" data-testid="approve-warning">
                    Lo marcado «Corrige el plan» sigue sin corregir: tal como está, esas acciones o resultados no llegarán.
                  </p>
                )}
              </>
            ) : (
              <p className="text-[17px] leading-[1.5] text-ink">¿Apruebas este sprint? Desde ese momento será tu decisión, no una sugerencia.</p>
            )}
            <p className="mt-3 text-[15px] leading-[1.45] text-ink-3" data-testid="approve-simulated">
              Es una demostración: la aprobación es simulada, vive solo en esta página y no crea ningún sprint en ELYUM.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <Primary
                testId="approve"
                onClick={() => {
                  set((st) => ({
                    ...st,
                    sprint: approve(sp, new Date().toISOString()),
                    notice: cats.length ? `Aprobación simulada con ${cats.length === 1 ? 'una reserva aceptada' : `${cats.length} reservas aceptadas`}. No se ha guardado nada.` : 'Aprobación simulada. No se ha guardado nada.',
                    noticeAt: '#/sprint',
                  }))
                  go('#/sprint')
                }}
              >
                {cats.length ? 'Sí, aprobar con estas reservas (simulado)' : 'Sí, aprobar mi sprint (simulado)'}
              </Primary>
              <Secondary testId="approve-cancel" onClick={() => setConfirming(false)}>
                Todavía no
              </Secondary>
            </div>
          </div>
        )}
      </section>

      {/* Grok stays optional and out of the main flow. */}
      <section className="mt-6">
        <More id="sprint-demo:revision:grok" title="Opinión de Grok" hint="Opcional y simulada; no cambia el plan" testId="grok">
          <GrokList sp={sp} />
        </More>
      </section>
    </div>
  )
}

function GrokList({ sp }: { sp: Sprint }) {
  const { s } = useDemo()
  const obs = grokReview(s.data, sp, today())
  return (
    <div data-testid="grok-list">
      <h2 className="text-[15px] font-medium text-ink-3">
        Grok, asesor opcional
        <AiTag who="Grok" />
      </h2>
      {obs.length ? (
        obs.map((o, i) => (
          <p key={i} className="py-1.5 text-[16px] leading-[1.45] text-ink-2">
            <span className="text-ink-3">{TONE_LABEL[o.tone]}: </span>
            {o.text}
          </p>
        ))
      ) : (
        <p className="py-1.5 text-[16px] text-ink-3">No ve riesgos, desviaciones ni sobrecarga.</p>
      )}
      <p className="mt-1 text-[14px] text-ink-3">Es una simulación. Grok observa; no cambia el plan ni decide por ti.</p>
    </div>
  )
}

// ── After the (simulated) approval: the next action first ───────────────────

/** The month chosen in «Resultados del mes», kept while the page is open. */
let exploreMonth: Month | null = null

const FOCUS_HEAD: Record<Focus['kind'], string> = {
  hacer: 'Qué necesitas hacer',
  'visto-bueno': 'Qué necesitas decidir',
  decidir: 'Qué necesitas decidir',
  preparar: 'Qué puedes decidir ya',
  esperar: 'Qué falta resolver primero',
  empieza: 'Lo primero, el 1 de diciembre',
  nada: 'Nada pendiente',
}
const FOCUS_ORB: Record<Focus['kind'], string> = {
  hacer: 'Abrir esta acción',
  'visto-bueno': 'Dar mi visto bueno',
  decidir: 'Tomar esta decisión',
  preparar: 'Tomar esta decisión',
  esperar: 'Ver qué la frena',
  empieza: 'Ver esta acción',
  nada: 'Ver el plan completo',
}

function ActivePlan() {
  const { s, set } = useDemo()
  const sp = s.sprint!
  const day = today()
  const now = monthOf(day)
  const current = MONTHS.find((m) => m.key === now.month)!
  const [month, setMonthState] = useState<Month>(() => exploreMonth ?? now.month)
  const setMonth = (m: Month) => {
    exploreMonth = m
    setMonthState(m)
  }
  const [starOpen, setStarOpen] = useState(false)
  const [reopen, setReopen] = useState(false)
  const focus = focusNow(s.data, sp, day)
  const startsIn = now.before ? daysUntil(day, PERIOD.start) : 0
  const reveal = useReveal()
  const pillarIndex = (id: string) => sp.pillars.findIndex((p) => p.id === id)
  const actions = (key: Month, pillarId: string) => planned(s.data, sp, key).filter((r) => r.pillar.id === pillarId)
  const actionRows = (key: Month, pillarId: string) => {
    const mine = actions(key, pillarId)
    return mine.length ? (
      mine.map((r) => {
        const k = kindOf(r.stage)
        return <Row key={r.action.id} href={taskHref(r.task)} title={r.task.title} done={k === 'terminada'} sub={k !== 'terminada' ? <KindTag kind={k} label={KIND_LABEL[k]} /> : undefined} testId="plan-action" />
      })
    ) : (
      <p className="pl-warn py-2 text-[16px] text-[#5f3a00]">Sin acciones este mes: falta planificarlo.</p>
    )
  }
  const it = focus.item
  const missing = it && focus.kind !== 'hacer' ? needs(s.data, it.task) : undefined
  return (
    <div data-testid="plan-active" data-sprint="demo-aprobado-simulado" className="flex flex-col">
      <div {...reveal(0)}>
        <a href="#/" className="hit pl-back -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-[16px] text-ink-3" data-testid="sprint-back">
          <svg aria-hidden viewBox="0 0 16 16" className="size-4">
            <path d="M10 3.5 5.5 8 10 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Proyectos
        </a>
      </div>
      <div {...reveal(0.02, 'mt-2')}>
        <Kicker>{now.before ? `Empieza el 1 de diciembre, en ${startsIn} días` : now.after ? 'Plan terminado' : `${current.label}, mes ${MONTHS.indexOf(current) + 1} de 3`}</Kicker>
      </div>
      <p {...reveal(0.03, 'surface-quiet mt-3 rounded-[18px] px-4 py-2.5 text-[15px] leading-[1.45] text-ink-2')} data-testid="simulated-approval">
        <span className="font-medium text-ink">Aprobación simulada.</span> Es la demostración del estado después de aprobar: proyectos inventados, nada guardado. En ELYUM no hay ningún sprint aprobado.
      </p>

      {/* The north star, always at hand but compact: one tap shows it whole. */}
      <button type="button" aria-expanded={starOpen} onClick={() => setStarOpen(!starOpen)} {...reveal(0.04, 'hit surface-quiet mt-3 flex w-full items-start gap-3 rounded-[20px] px-3 py-2.5 text-left')} data-testid="north-star">
        <span className="mt-0.5 shrink-0">
          <StarOrb size={32} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-medium text-ink-3">Estrella polar</span>
          <span className={`text-[16px] leading-[1.45] text-ink ${starOpen ? 'block' : 'line-clamp-2'}`} data-testid="north-star-text">
            {sp.northStar}
          </span>
        </span>
      </button>

      {/* A · Este mes: the result being sought, in brief. */}
      <section {...reveal(0.12, 'mt-5')} data-testid="this-month">
        <h2 className="text-[15px] font-medium text-ink-3">{now.before ? 'Para diciembre' : `Este mes · ${current.label}`}</h2>
        <ol className="mt-1">
          {sp.pillars.map((p, pi) => (
            <li key={p.id} className="flex items-start gap-2.5 py-0.5" data-testid="this-month-result">
              <span className="pl-node mt-0.5 grid size-6 shrink-0 place-items-center text-[14px] font-semibold text-[#2c3350]" aria-label={`Pilar ${pi + 1}`}>
                {pi + 1}
              </span>
              <span className="text-[17px] leading-[1.4] text-ink">{p.results[now.month]}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* B · Continúa aquí: one action or decision, why it matters, what is missing, and the rule that chose it. */}
      <section {...reveal(0.24, 'surface mt-4 rounded-[24px] px-4 pt-4 pb-3 shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-electric)_28%,transparent),0_24px_46px_-24px_rgba(58,130,246,0.4)]')} data-testid="continue-here" data-kind={focus.kind}>
        <h2 className="text-[15px] font-medium text-ink-3">
          Continúa aquí{it && <span className="font-normal"> · {FOCUS_HEAD[focus.kind].toLowerCase()}</span>}
        </h2>
        {it ? (
          <>
            <p className="mt-1 text-[20px] leading-[1.35] font-medium text-ink" data-testid="continue-title">
              {it.task.title} <KindTag kind={kindOf(it.stage)} label={KIND_LABEL[kindOf(it.stage)]} />
            </p>
            <dl className="mt-2 text-[16px] leading-[1.45]">
              <div data-testid="continue-why">
                <dt className="inline font-medium text-ink-3">Por qué importa: </dt>
                <dd className="inline text-ink">
                  acerca «{it.pillar.results[focus.month]}» (pilar {pillarIndex(it.pillar.id) + 1}).
                </dd>
              </div>
              {focus.kind !== 'hacer' && (
                <div className="mt-1" data-testid="continue-missing">
                  <dt className="inline font-medium text-ink-3">Qué falta: </dt>
                  <dd className="inline text-ink">{focus.kind === 'empieza' ? `que empiece el sprint.${missing ? ` ${missing}` : ''}` : (missing ?? 'nada más.')}</dd>
                </div>
              )}
            </dl>
            <div className="mt-2">
              <OrbButton testId="continue-open" label={FOCUS_ORB[focus.kind]} onPress={() => go(taskHref(it.task))} />
            </div>
            <p className="mt-1 text-[14px] leading-[1.45] text-ink-3" data-testid="continue-rule">
              Por qué esta: {focus.rule.charAt(0).toLowerCase() + focus.rule.slice(1)}
            </p>
          </>
        ) : (
          <p className="mt-2 text-[17px] leading-[1.45] text-ink" data-testid="continue-rule">
            {focus.rule}
          </p>
        )}
      </section>

      {/* C · Explorar: everything else, one tap away and closed until asked for. */}
      <section {...reveal(0.36, 'mt-6')} data-testid="explore">
        <h2 className="text-[15px] font-medium text-ink-3">Explorar</h2>
        <More id="sprint-demo:plan:resultados" testId="explore-results" title="Resultados del mes" hint="Elige un mes y abre un resultado">
          <Timeline month={month} onPick={setMonth} testId="plan-months" />
          <div className="mt-2" data-testid="month-body">
            {sp.pillars.map((p, pi) => (
              <More
                key={`${month}-${p.id}`}
                id={`sprint-demo:plan:mes:${month}:${p.id}`}
                testId="month-result-item"
                lead={
                  <span className="pl-node grid size-8 shrink-0 place-items-center self-start text-[15px] font-medium text-[#3e4560]" aria-label={`Pilar ${pi + 1}`}>
                    {pi + 1}
                  </span>
                }
                title={<span className="block text-[19px] leading-[1.35] font-normal">{p.results[month]}</span>}
              >
                <p className="text-[15px] text-ink-3">
                  {p.name} · {actionsText(actions(month, p.id).length)}
                </p>
                {actionRows(month, p.id)}
              </More>
            ))}
          </div>
        </More>
        <More id="sprint-demo:plan:pilares" testId="pillars" title="Mis tres pilares" hint="Su resultado en cada mes y sus mapas">
          {sp.pillars.map((p, pi) => (
            <div key={p.id} className="flex items-start gap-3 border-b border-[var(--line)] py-3 last:border-b-0" data-testid="pillar">
              <span className="pl-node grid size-8 shrink-0 place-items-center text-[15px] font-medium text-[#3e4560]" aria-hidden>
                {pi + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[19px] leading-[1.3] font-medium text-ink">{p.name}</h3>
                {s.boceto.purposes[p.id] && <p className="mt-1 text-[16px] leading-[1.45] text-ink-2">{s.boceto.purposes[p.id]}</p>}
                <ul className="mt-1">
                  {MONTHS.map((m) => (
                    <li key={m.key} className="text-[16px] leading-[1.5] text-ink-2">
                      <span className="text-ink-3">{m.short} · </span>
                      {p.results[m.key]}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[16px] leading-[1.6] text-ink-3" data-testid="pillar-projects">
                  Mapa de{' '}
                  {projectsOfPillar(s.data, sp, p.id).map((id, k) => (
                    <span key={id}>
                      {k > 0 && ' · '}
                      <a className="hit text-electric underline decoration-[color-mix(in_srgb,var(--color-electric)_35%,transparent)] underline-offset-4" href={mapHref(id)}>
                        {s.data.projects.find((x) => x.id === id)?.name}
                      </a>
                    </span>
                  ))}
                </p>
              </div>
            </div>
          ))}
        </More>
        <More id="sprint-demo:plan:completo" testId="plan-full" title="Plan completo" hint="Las acciones de los tres meses">
          {MONTHS.map((m) => {
            const all = planned(s.data, sp, m.key)
            return (
              <div key={m.key} className="mt-4 first:mt-0" data-testid="full-month">
                <p className="pl-title text-[19px] text-ink">
                  {m.label} <span className="text-[15px] font-normal text-ink-3">· {actionsText(all.length)}</span>
                </p>
                {sp.pillars.map((p, pi) => (
                  <div key={p.id} className="mt-2 border-l-2 border-[var(--line)] pl-3" data-testid="full-pillar">
                    <p className="text-[15px] font-medium text-ink-3">
                      Pilar {pi + 1} · {p.name}
                    </p>
                    <p className="text-[17px] leading-[1.4] text-ink" data-testid="full-result">
                      {p.results[m.key]}
                    </p>
                    {actionRows(m.key, p.id)}
                  </div>
                ))}
              </div>
            )
          })}
        </More>
        <More id="sprint-demo:plan:ajustar" testId="adjust" title="Ajustar estrategia" hint="Revisar el plan u opinión de Grok">
          <p className="text-[16px] leading-[1.5] text-ink-2">Aprobación simulada el {shortDate(sp.approvedAt ?? new Date().toISOString())}.</p>
          <div className="mt-3" data-testid="adjust-reopen">
            {!reopen ? (
              <Secondary testId="adjust-reopen-start" onClick={() => setReopen(true)}>
                Revisar la estrategia
              </Secondary>
            ) : (
              <div className="surface rounded-[18px] px-3 py-3">
                <p className="text-[16px] leading-[1.45] text-ink">El sprint volverá a ser un borrador hasta que lo apruebes otra vez. Se conservan tu estrella polar, tus pilares y tus acciones.</p>
                <div className="mt-2 flex flex-col gap-2">
                  <Primary
                    testId="adjust-reopen-confirm"
                    onClick={() => {
                      set((st) => ({ ...st, sprint: { ...sp, status: 'borrador', approvedAt: undefined }, boceto: { ...st.boceto, scene: 4, reached: 5, hoursOk: true, month: now.month }, notice: 'El sprint vuelve a ser un borrador.', noticeAt: sceneHref(4) }))
                      go(sceneHref(4))
                    }}
                  >
                    Sí, revisarla
                  </Primary>
                  <Secondary onClick={() => setReopen(false)}>Todavía no</Secondary>
                </div>
              </div>
            )}
          </div>
          <div className="mt-4">
            <GrokList sp={sp} />
          </div>
          <div className="mt-4 border-t border-[var(--line)] pt-3">
            <button
              type="button"
              className="hit inline-flex min-h-11 items-center text-[16px] text-ink-2 underline underline-offset-4"
              data-testid="demo-restart"
              onClick={() => {
                exploreMonth = null
                openCategory = null
                set((st) => ({ ...st, sprint: null, boceto: freshBoceto(), notice: 'La demostración empieza de nuevo.', noticeAt: '#/sprint' }))
              }}
            >
              Empezar la demostración de nuevo
            </button>
          </div>
        </More>
      </section>
    </div>
  )
}
