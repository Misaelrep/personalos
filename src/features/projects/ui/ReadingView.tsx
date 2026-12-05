import { Fragment, type ReactNode } from 'react'
import { Inline, plainText } from './inline'
import { Label } from '../../../components/ui/Label'
import { displayRef } from '../domain/ids'
import type { ProjectsData, Task } from '../domain/types'
import { causeText, type Cause } from './attention'
import { APPROVAL_LABEL, CONDITION_LABEL, REQUIREMENT_STATE_LABEL, STAGE_HINT, STAGE_LABEL, VERIFICATION_LABEL, WORK_CLASS_LABEL } from './labels'
import { mapHref, readingHref } from './MapView'
import { Card, Empty, Field, Mono, StageChip, Title, TopBar } from './parts'
import { taskReadingOf } from './orientacion'
import { Fold, OriginLegend, OriginTag, Question, Said } from './OrientationParts'
import { taskDetail } from './view'

/**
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
    <a href={href} data-testid={testId} className="hit inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-[color-mix(in_srgb,var(--color-electric)_35%,transparent)] px-4 text-[14px] text-electric active:bg-[var(--line)]">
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
      {displayRef(t) && <span className="ml-1.5 font-mono text-[12px] text-ink-3">{displayRef(t)}</span>}
    </a>
  )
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

  // The action that matches the situation. It only ever leads somewhere: the ficha changes nothing.
  const action =
    r.stage === 'bloqueada' && r.waitsFor.length > 0 ? (
      <Action href={readingHref(r.waitsFor[0])} testId="reading-action">
        Ver {r.waitsFor.length === 1 ? 'la tarea de la que depende' : 'la primera tarea de la que depende'}
      </Action>
    ) : r.stage === 'cerrada' ? null : (
      <Action href={open} testId="reading-action">
        {r.stage === 'por-clasificar'
          ? 'Aclarar su estado en la tarea'
          : r.stage === 'por-verificar'
            ? 'Confirmarlo en la tarea'
            : r.stage === 'en-aprobacion'
              ? 'Revisar y decidir en la tarea'
              : r.stage === 'bloqueada'
                ? 'Ver la tarea para decidir'
                : 'Abrir la tarea'}
      </Action>
    )

  // Keyed by what it shows: going from one to another starts with every block closed again.
  return (
    <Fragment key={taskId}>
      <TopBar back={project ? mapHref(project.id) : '#/'} backLabel={project ? 'Mapa del proyecto' : 'Proyectos'} />
      <Title
        kicker={
          <div className="flex items-center gap-2.5">
            <Label>Ficha</Label>
            <Mono>{displayRef(t) ?? 'sin ID'}</Mono>
          </div>
        }
      >
        <span className="text-[24px]"><Inline text={t.title} /></span>
      </Title>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StageChip stage={r.stage} />
        <OriginTag origin="calculo" />
      </div>
      <OriginLegend />

      <Card className="mt-2 px-4 py-5" testId="reading-orientation">
        <Question q="Qué debo hacer" testId="reading-do">
          {deliverable && (
            <Said origin="dossier">Lo que tiene que quedar: <Inline text={deliverable} /></Said>
          )}
          {next ? (
            <Said origin="anotado">Siguiente acción: <Inline text={next} /></Said>
          ) : (
            <Said origin="por-definir">{deliverable ? 'Los pasos para lograrlo no están escritos.' : 'El dossier solo la nombra: no dice qué debe quedar ni los pasos.'}</Said>
          )}
        </Question>

        <Question q="Para qué sirve" testId="reading-why">
          {project && (
            <Said origin="dossier" testId="reading-context">
              {area ? <>Forma parte del área «<Inline text={area} />» de </> : <>Forma parte de </>}«<Inline text={project.name} />».
              {objective && <> Objetivo del proyecto: <Inline text={objective} /></>}
            </Said>
          )}
          {project && !objective && <Said origin="por-definir">El objetivo del proyecto está por definir.</Said>}
          {r.waiters.length > 0 && (
            <Said origin="calculo" testId="reading-waiters">
              {r.waiters.length === 1 ? '1 tarea abierta espera' : `${r.waiters.length} tareas abiertas esperan`} directamente a esta, como {named(r.waiters[0])}. No es una prioridad.
            </Said>
          )}
        </Question>

        <Question q="Qué necesito resolver ahora" testId="reading-resolve">
          <Said origin="calculo">
            <span className="font-medium">{STAGE_LABEL[r.stage]}.</span>{' '}
            {r.causes.length ? r.causes.map((c) => shortCause(c)).join(' ') : `${STAGE_HINT[r.stage]}.`}
          </Said>
          {action}
        </Question>
      </Card>

      <Fold testId="reading-understand" title="Comprender" hint="Cuándo se da por hecha y qué permite después">
        <Question q="Cuándo se da por hecha">
          {t.acceptance.length ? (
            <Said origin="dossier">
              <ul className="flex flex-col gap-1">
                {t.acceptance.map((a, i) => (
                  <li key={i}><Inline text={a} /></li>
                ))}
              </ul>
            </Said>
          ) : (
            <Said origin="por-definir">El dossier no dice cuándo se da por hecha.</Said>
          )}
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
          {t.estimate?.literal ? <Said origin="dossier">{t.estimate.literal}</Said> : <Said origin="por-definir">El dossier no lo estima.</Said>}
        </Question>
      </Fold>

      <Fold testId="reading-trace" title="Trazabilidad" hint="Estados, dependencias y documentación original">
        <Question q="Estados, por separado" testId="reading-states">
          <Card className="px-4 py-1">
            <Field label="Estado en el dossier (literal)">«<Inline text={t.status} />»</Field>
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
            <Said origin="dossier">Sin requisitos.</Said>
          ) : (
            <div className="flex flex-col gap-2">
              {(t.requirements ?? []).map((req) => {
                const st = d.blockers.requirements.find((x) => x.requirement.id === req.id)
                return (
                  <Card key={req.id} className="px-4 py-3" testId="reading-requirement">
                    <p className="text-[15px] leading-[1.45] text-ink">«<Inline text={req.literal} />»</p>
                    <p className="mt-1 text-[12.5px] text-ink-3" data-testid="reading-mode">
                      {req.mode === 'alguna' ? 'Basta con una' : 'Hacen falta todas'} · {REQUIREMENT_STATE_LABEL[st?.state ?? 'cumplido'].toLowerCase()}
                    </p>
                    <ul className="mt-2 flex flex-col gap-1 text-[14px] text-ink-2">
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
                <Card className="px-4 py-3 text-[14px] text-ink-2">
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
            <Field label="Título">«<Inline text={t.title} />»</Field>
            <Field label="Área" missing="El dossier no la indica">{area ? <Inline text={area} /> : undefined}</Field>
            <Field label="Entregable" missing="El dossier no lo indica">{deliverable ? <Inline text={deliverable} /> : undefined}</Field>
            <Field label="Agente posible" missing="El dossier no lo indica">{t.delegation?.literal ? <Inline text={t.delegation.literal} /> : undefined}</Field>
            <Field label="Fuentes citadas" missing="Ninguna">{t.sourceRefs?.literal ? <Inline text={t.sourceRefs.literal} /> : undefined}</Field>
            <Field label="Procedencia">{t.origin ? `${t.origin.dossier}${t.origin.location ? ` · ${t.origin.location}` : ''}` : 'Creada en ELYUM'}</Field>
          </Card>
        </Question>
      </Fold>

      <div className="mt-8 flex flex-col gap-2">
        <Action href={open} testId="reading-open-task">Abrir la tarea completa</Action>
        <p className="px-1 text-[12.5px] leading-[1.45] text-ink-3">Esta ficha solo explica. Lo que decidas, lo decides en la tarea, como siempre.</p>
      </div>
    </Fragment>
  )
}
