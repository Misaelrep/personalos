import { Fragment, type ReactNode } from 'react'
import { Inline, plainText } from './inline'
import { Label } from '../../../components/ui/Label'
import { displayRef } from '../domain/ids'
import type { ProjectsData, Task } from '../domain/types'
import { causeText, type Cause, type Way } from './attention'
import { APPROVAL_LABEL, CONDITION_LABEL, REQUIREMENT_STATE_LABEL, STAGE_HINT, STAGE_LABEL, VERIFICATION_LABEL, WORK_CLASS_LABEL } from './labels'
import { mapHref, readingHref } from './MapView'
import { Card, Empty, Field, Mono, StageChip, Title, TopBar } from './parts'
import { fieldProvenance, objectiveProvenance, taskReadingOf, type FieldProvenance } from './orientacion'
import { Fold, OriginLegend, OriginTag, Question, Said } from './OrientationParts'
import type { DossierField } from '../import/plan'
import { taskDetail } from './view'
import { GAP, Sequence, Step } from './visual/Aparicion'
import { OrbLink } from './visual/Orbe'

/**
 * P90-1B · Visual layer from the approved prototype (e8c771b, TaskPage): the card appears in the order it is
 * read (title → qué debo hacer → para qué sirve → qué resolver → the action, 0,14 s apart, once per visit,
 * touchable from the first moment, nothing with reduced movement), and its main action is an orb. Same texts,
 * same sources, same links as P90-1.
 *
 * P90-1 · FICHA DE LECTURA of one task, in three levels: orientation (in view), «Comprender» and
 * «Trazabilidad» (closed). Read-only: it has no controls and writes nothing. Whatever is decided
 * is decided on the task's own screen (#/tarea/<id>), which stays as it was.
 */

const taskHrefOf = (t: Task) => `#/tarea/${encodeURIComponent(t.id)}`
const named = (t: Task) => `«${plainText(t.title)}»${displayRef(t) ? ` (${displayRef(t)})` : ''}`
const tareas = (n: number) => `${n} ${n === 1 ? 'tarea' : 'tareas'}`

/**
 * A cause in one sentence for the orientation level. A long wait for required tasks only is summed
 * up with its first task; the full list stays in «Trazabilidad · Dependencias». Anything else
 * (alternatives, conditions) is the engine's own sentence, unchanged.
 */
function shortCause(c: Cause): string {
  if (c.kind === 'espera' && c.groups.length === 0 && c.tasks.length > 3)
    return `Espera a ${tareas(c.tasks.length)} que aún no están terminadas, como ${named(c.tasks[0])}. Todas están en «Trazabilidad · Dependencias».`
  return causeText(c)
}

function Action({ href, children, testId }: { href: string; children: ReactNode; testId: string }) {
  return (
    <a href={href} data-testid={testId} className="hit pl-pill inline-flex min-h-12 items-center gap-1.5 self-start rounded-full border border-[rgba(255,255,255,0.85)] bg-[linear-gradient(180deg,rgba(255,255,255,0.85),rgba(236,238,245,0.7))] px-5 text-[16px] font-medium text-ink shadow-[inset_0_1px_0_#fff,0_8px_18px_-12px_rgba(30,34,60,0.4),0_0_0_1px_rgba(120,128,156,0.14)] active:scale-[0.985]">
      {children}
      <svg aria-hidden viewBox="0 0 16 16" className="size-4 shrink-0">
        <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  )
}

function TaskLink({ t }: { t: Task }) {
  return (
    <a href={readingHref(t)} className="text-electric underline-offset-2 hover:underline" data-testid="reading-link">
      <Inline text={t.title} />
      {displayRef(t) && <span className="ml-1.5 font-mono text-[14px] text-ink-3">{displayRef(t)}</span>}
    </a>
  )
}

/** A stored value as one line, for «Original del dossier». */
function asText(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined
  if (typeof v === 'string') return v.trim() || undefined
  if (Array.isArray(v)) return v.length ? v.map((x) => asText(x) ?? '').filter(Boolean).join(' · ') || undefined : undefined
  if (typeof v === 'object' && typeof (v as { literal?: unknown }).literal === 'string') return (v as { literal: string }).literal
  return String(v)
}

/**
 * P90-F02 · When a dossier field no longer holds what the import wrote, the original is shown next to the
 * current value, never instead of it.
 */
function Original({ p, testId = 'reading-original' }: { p: FieldProvenance; testId?: string }) {
  if (p.origin !== 'cambiado') return null
  const text = asText(p.original)
  return (
    <p className="text-[15px] leading-[1.45] text-ink-3" data-testid={testId}>
      Original del dossier: {text ? <>«<Inline text={text} />»</> : 'vacío (el dossier no lo indicaba)'}
    </p>
  )
}

/** One way out of an alternative: a task to open (never called a must), a condition to confirm, or an unknown ID. */
function WayLine({ w }: { w: Way }) {
  if (w.kind === 'tarea') return <TaskLink t={w.task} />
  if (w.kind === 'condicion')
    return (
      <span>
        Confirmar «<Inline text={w.literal} />»
      </span>
    )
  return <span>«{w.id}», que no existe en los datos</span>
}

export function ReadingView({ data, taskId }: { data: ProjectsData; taskId: string }) {
  const r = taskReadingOf(data, taskId)
  const d = taskDetail(data, taskId)
  if (!r || !d) {
    return (
      <>
        <TopBar back="#/" backLabel="Proyectos" />
        <Empty>Esta tarea no existe en los datos guardados.</Empty>
      </>
    )
  }
  const { task: t, project } = r
  const open = `${taskHrefOf(t)}`
  const objective = project?.objective?.trim()
  const area = t.area?.trim()
  const deliverable = t.deliverable?.trim()
  const next = t.nextAction?.trim()
  const pv = (f: DossierField) => fieldProvenance(t, f)
  const objectiveFrom = project ? objectiveProvenance(project) : 'sin-confirmar'

  // The action that matches the situation. It only ever leads somewhere: the ficha changes nothing.
  // P90-F01 · Only a task needed in every case is called «la tarea de la que depende». Alternatives are
  // listed as such («basta con una»), each one open to consult, and none of them is presented as a must.
  const blocked = r.stage === 'bloqueada'
  const alternatives =
    blocked && r.alternatives.length > 0 ? (
      <div className="flex flex-col gap-2" data-testid="reading-alternatives">
        {r.alternatives.map((g, i) => (
          <div key={i} className="relative pl-5">
            <span aria-hidden className="absolute top-1 bottom-1 left-1.5 w-[2px] rounded-full bg-[linear-gradient(180deg,rgba(214,206,240,0.95),rgba(200,216,238,0.95)_50%,rgba(242,218,220,0.8))]" />
            <p className="pl-mono text-[14px] text-ink-3">{r.alternatives.length > 1 ? `Alternativas ${i + 1} · basta con una` : 'Alternativas · basta con una'}</p>
            <ul className="mt-1 flex flex-col gap-1 text-[16px] leading-[1.45] text-ink-2">
              {g.map((w, j) => (
                <li key={j} data-testid="reading-way" data-kind={w.kind}>
                  <WayLine w={w} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    ) : null
  const action =
    blocked && r.mustWait.length > 0 ? (
      <OrbLink href={readingHref(r.mustWait[0])} testId="reading-action">
        {r.mustWait.length === 1 ? 'Ver la tarea de la que depende' : `Ver la primera de las ${r.mustWait.length} tareas de las que depende`}
      </OrbLink>
    ) : r.stage === 'cerrada' ? null : (
      <OrbLink href={open} testId="reading-action">
        {r.stage === 'por-clasificar'
          ? 'Aclarar su estado en la tarea'
          : r.stage === 'por-verificar'
            ? 'Confirmarlo en la tarea'
            : r.stage === 'en-aprobacion'
              ? 'Revisar y decidir en la tarea'
              : r.stage === 'bloqueada'
                ? 'Ver la tarea para decidir'
                : 'Abrir la tarea'}
      </OrbLink>
    )

  // Keyed by what it shows: going from one to another starts with every block closed again.
  return (
    <Fragment key={taskId}>
    <Sequence id={`ficha:${taskId}`} length={0.1 + 4 * GAP}>
      <TopBar back={project ? mapHref(project.id) : '#/'} backLabel={project ? 'Mapa del proyecto' : 'Proyectos'} />
      <Step at={0}>
      <Title
        kicker={
          <div className="flex items-center gap-2.5">
            <Label>Ficha</Label>
            <Mono>{displayRef(t) ?? 'sin ID'}</Mono>
          </div>
        }
      >
        <span className="text-[28px] leading-[1.15]"><Inline text={t.title} /></span>
      </Title>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StageChip stage={r.stage} />
        <OriginTag origin="calculo" />
      </div>
      </Step>
      <OriginLegend />

      <Card className="mt-2 px-4 py-5" testId="reading-orientation">
        <Question q="Qué debo hacer" testId="reading-do" at={0.1}>
          {deliverable && (
            <Said origin={pv('deliverable').origin} testId="reading-deliverable">Lo que tiene que quedar: <Inline text={deliverable} /></Said>
          )}
          {next ? (
            <Said origin="anotado">Siguiente acción: <Inline text={next} /></Said>
          ) : (
            <Said origin="por-definir">{deliverable ? 'Los pasos para lograrlo no están escritos.' : 'Solo consta su título: no dice qué debe quedar ni los pasos.'}</Said>
          )}
        </Question>

        <Question q="Para qué sirve" testId="reading-why" at={0.1 + GAP}>
          {project && (
            <p className="text-[17px] leading-[1.5] text-ink" data-testid="reading-context">
              {area ? <>Forma parte del área «<Inline text={area} />» de </> : <>Forma parte de </>}«<Inline text={project.name} />».
            </p>
          )}
          {project && objective && (
            <Said origin={objectiveFrom} testId="reading-objective">Objetivo del proyecto: <Inline text={objective} /></Said>
          )}
          {project && !objective && <Said origin="por-definir">El objetivo del proyecto está por definir.</Said>}
          {r.waiters.length > 0 && (
            <Said origin="calculo" testId="reading-waiters">
              {r.waiters.length === 1 ? '1 tarea abierta espera' : `${r.waiters.length} tareas abiertas esperan`} directamente a esta, como {named(r.waiters[0])}. No es una prioridad.
            </Said>
          )}
        </Question>

        <Question q="Qué necesito resolver ahora" testId="reading-resolve" at={0.1 + 2 * GAP}>
          <Said origin="calculo">
            <span className="font-medium">{STAGE_LABEL[r.stage]}.</span>{' '}
            {r.causes.length ? r.causes.map((c) => shortCause(c)).join(' ') : `${STAGE_HINT[r.stage]}.`}
          </Said>
          {alternatives}
        </Question>
        {action && (
          <Step at={0.1 + 3 * GAP} className="mt-6">
            {action}
          </Step>
        )}
      </Card>

      <Fold testId="reading-understand" title="Comprender" hint="Cuándo se da por hecha y qué permite después">
        <Question q="Cuándo se da por hecha">
          {t.acceptance.length ? (
            <Said origin={pv('acceptance').origin} testId="reading-acceptance">
              <ul className="flex flex-col gap-1">
                {t.acceptance.map((a, i) => (
                  <li key={i}><Inline text={a} /></li>
                ))}
              </ul>
            </Said>
          ) : (
            <Said origin="por-definir">No consta cuándo se da por hecha.</Said>
          )}
          <Original p={pv('acceptance')} />
        </Question>
        <Question q="Qué permite hacer después" testId="reading-after">
          {r.waiters.length ? (
            <Said origin="calculo">
              <ul className="flex flex-col gap-1">
                {r.waiters.map((w) => (
                  <li key={w.id}><TaskLink t={w} /></li>
                ))}
              </ul>
            </Said>
          ) : (
            <Said origin="calculo">Ninguna tarea abierta espera directamente a esta.</Said>
          )}
        </Question>
        <Question q="Tiempo">
          {t.estimate?.literal ? <Said origin={pv('estimate').origin}>{t.estimate.literal}</Said> : <Said origin="por-definir">No consta una estimación.</Said>}
          <Original p={pv('estimate')} />
        </Question>
      </Fold>

      <Fold testId="reading-trace" title="Trazabilidad" hint="Estados, dependencias y documentación original">
        <Question q="Estados, por separado" testId="reading-states">
          <Card className="px-4 py-1">
            <Field label="Estado actual">
              <span className="flex flex-col items-start gap-1" data-testid="reading-status-now">
                <OriginTag origin={pv('status').origin} />
                <span>«<Inline text={t.status} />»</span>
              </span>
            </Field>
            <Field label="Estado al importar (dossier)" missing={t.origin ? 'No consta: la importación no guardó una copia' : 'No aplica: creada en ELYUM'}>
              {pv('status').knowsOriginal ? (
                <span data-testid="reading-status-original">«<Inline text={asText(t.origin?.snapshot?.status) ?? ''} />»</span>
              ) : undefined}
            </Field>
            <Field label="Ejecutada">
              {d.track.executed.state === 'si' ? 'Sí' : d.track.executed.state === 'sin-decidir' ? 'Sin dato: el estado no está aclarado' : `No (${WORK_CLASS_LABEL[d.track.executed.workClass!]})`}
            </Field>
            <Field label="Verificada">{VERIFICATION_LABEL[d.track.verified.state]}</Field>
            <Field label="Aprobada">{APPROVAL_LABEL[d.track.approved.state]}</Field>
            <Field label="Evidencias">{t.evidence.length ? t.evidence.map((e) => e.label).join(' · ') : 'Ninguna registrada'}</Field>
          </Card>
        </Question>
        <Question q="Dependencias" testId="reading-deps">
          {!t.requirements?.length && !t.dependsOn.length ? (
            <Said origin={pv('requirements').origin}>Sin requisitos.</Said>
          ) : (
            <div className="flex flex-col gap-2">
              {(t.requirements ?? []).map((req) => {
                const st = d.blockers.requirements.find((x) => x.requirement.id === req.id)
                return (
                  <Card key={req.id} className="px-4 py-3" testId="reading-requirement">
                    <p className="text-[16px] leading-[1.45] text-ink">«<Inline text={req.literal} />»</p>
                    <p className="mt-1 text-[15px] text-ink-3" data-testid="reading-mode">
                      {req.mode === 'alguna' ? 'Basta con una' : 'Hacen falta todas'} · {REQUIREMENT_STATE_LABEL[st?.state ?? 'cumplido'].toLowerCase()}
                    </p>
                    <ul className="mt-2 flex flex-col gap-1 text-[16px] text-ink-2">
                      {req.options.map((o, i) => {
                        if (o.kind === 'condicion')
                          return (
                            <li key={i}>
                              <Inline text={o.literal} /> · <span className="text-ink-3">{CONDITION_LABEL[o.state]}</span>
                            </li>
                          )
                        const task = data.tasks.find((x) => x.id === o.taskId)
                        return <li key={i}>{task ? <TaskLink t={task} /> : <span>{o.taskId.replace(/^src:/, '')} · no existe en los datos</span>}</li>
                      })}
                    </ul>
                  </Card>
                )
              })}
              {t.dependsOn.length > 0 && (
                <Card className="px-4 py-3 text-[16px] text-ink-2">
                  Depende también de:{' '}
                  {t.dependsOn.map((id, i) => {
                    const task = data.tasks.find((x) => x.id === id)
                    return (
                      <span key={id}>
                        {i > 0 && ', '}
                        {task ? <TaskLink t={task} /> : `${id.replace(/^src:/, '')} (no existe)`}
                      </span>
                    )
                  })}
                </Card>
              )}
            </div>
          )}
        </Question>
        <Question q="Documentación original" testId="reading-docs">
          <Card className="px-4 py-1">
            <Field label="ID">{displayRef(t) ? <Mono>{displayRef(t)}</Mono> : undefined}</Field>
            {(
              [
                ['title', 'Título', t.title],
                ['area', 'Área', area],
                ['deliverable', 'Entregable', deliverable],
                ['delegation', 'Agente posible', t.delegation?.literal],
                ['sourceRefs', 'Fuentes citadas', t.sourceRefs?.literal],
              ] as const
            ).map(([f, label, value]) => (
              <Field key={f} label={label} missing="No consta">
                {value ? (
                  <span className="flex flex-col items-start gap-1" data-testid={`reading-doc-${f}`}>
                    <OriginTag origin={pv(f).origin} />
                    <span>«<Inline text={value} />»</span>
                    <Original p={pv(f)} />
                  </span>
                ) : undefined}
              </Field>
            ))}
            <Field label="Procedencia">{t.origin ? `${t.origin.dossier}${t.origin.location ? ` · ${t.origin.location}` : ''}` : 'Creada en ELYUM'}</Field>
          </Card>
        </Question>
      </Fold>

      <div className="mt-8 flex flex-col gap-2">
        <Action href={open} testId="reading-open-task">Abrir la tarea completa</Action>
        <p className="px-1 text-[15px] leading-[1.45] text-ink-3">Esta ficha solo explica. Lo que decidas, lo decides en la tarea, como siempre.</p>
      </div>
    </Sequence>
    </Fragment>
  )
}
