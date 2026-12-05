import { describe, expect, it } from 'vitest'
import { briefOf } from './contexto'
import { adjusted, formOf, legibleAcceptance, legibleDeliverable } from './redaccion'
import { INITIAL } from './store'

describe('redacción legible del dossier (solo presentación)', () => {
  it('corrige la concordancia de los entregables «… listo»', () => {
    expect(legibleDeliverable('La lista de voluntarios listo')).toBe('La lista de voluntarios terminada')
    expect(legibleDeliverable('Las piezas de ejemplo listo')).toBe('Las piezas de ejemplo listas')
    expect(legibleDeliverable('Los turnos de riego listo')).toBe('Los turnos de riego listos')
    expect(legibleDeliverable('El horario listo')).toBe('El horario listo')
    expect(legibleDeliverable('Arcilla y esmaltes listo')).toBe('Arcilla y esmaltes listos')
    expect(legibleDeliverable('Fotos a los vecinos listo')).toBe('Fotos a los vecinos listas')
    expect(legibleDeliverable('Qué parcelas se cultivan listo')).toBe('Resuelto: qué parcelas se cultivan')
    expect(legibleDeliverable('Que el enlace de suscripción funciona listo')).toBe('Comprobado que el enlace de suscripción funciona')
  })
  it('corrige la aceptación y deja intacto lo que no sigue el patrón', () => {
    expect(legibleAcceptance('Queda hecho cuando las normas del huerto está terminado y anotado')).toBe('Queda hecho cuando las normas del huerto están terminadas y anotadas.')
    expect(legibleAcceptance('Queda hecho cuando si el curso dura 6 u 8 sesiones está decidido y anotado')).toBe('Queda hecho cuando se ha decidido y anotado si el curso dura 6 u 8 sesiones.')
    expect(legibleDeliverable('Decisión escrita')).toBe('Decisión escrita')
    expect(adjusted('Decisión escrita', 'Decisión escrita')).toBe(false)
    expect(formOf('tres búsquedas reales')).toEqual({ fem: true, plural: true })
  })
  it('no modifica los datos del dossier', () => {
    const before = JSON.stringify(INITIAL.tasks)
    for (const t of INITIAL.tasks) {
      if (t.deliverable) legibleDeliverable(t.deliverable)
      t.acceptance.forEach(legibleAcceptance)
      briefOf(INITIAL, t)
    }
    expect(JSON.stringify(INITIAL.tasks)).toBe(before)
  })
  it('las revisiones explican su propósito con datos reales o preguntan, sin frases genéricas', () => {
    for (const t of INITIAL.tasks.filter((x) => /^Revisar/.test(x.title))) {
      const b = briefOf(INITIAL, t)
      expect(b.porque).not.toMatch(/construir encima/)
      expect(b.hacer).not.toMatch(/^Comprobar que .* quedó/)
      if (b.question) expect(b.porque).toMatch(/\?$/)
    }
    const hue21 = INITIAL.tasks.find((x) => x.sourceId === 'HUE-21')!
    expect(briefOf(INITIAL, hue21).porque).toMatch(/tareas esperan a esta revisión/)
  })
  it('no repite el título como «qué hacer»', () => {
    const t = INITIAL.tasks.find((x) => x.sourceId === 'BOL-02')!
    expect(briefOf(INITIAL, t).hacer).toBe('')
  })
})
