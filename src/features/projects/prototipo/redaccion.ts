/**
 * PROTOTYPE · Readable wording of the dossier's own sentences, shown, never stored.
 *
 * The synthetic dossier writes every deliverable as «{object} listo» and every acceptance as
 * «Queda hecho cuando {object} está terminado y anotado», whatever the object's gender, number or
 * form («La lista de voluntarios listo», «Qué parcelas se cultivan listo»). Here only the agreement
 * is corrected; no word of meaning is added. The original text is never changed: the screen marks
 * the adjusted version («Redacción ajustada») and keeps the literal in «Documentación original».
 */

interface Agreement {
  fem: boolean
  plural: boolean
}

/** «qué/dónde/cuál… », or «que …»: a clause, not a thing that can be «lista». */
type Form = Agreement | 'pregunta' | 'que'

const ARTICLE: Record<string, Agreement> = {
  el: { fem: false, plural: false },
  un: { fem: false, plural: false },
  la: { fem: true, plural: false },
  una: { fem: true, plural: false },
  los: { fem: false, plural: true },
  unos: { fem: false, plural: true },
  las: { fem: true, plural: true },
  unas: { fem: true, plural: true },
}

const NUMBERS = new Set(['dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'doce'])
/** Nouns whose ending misleads. */
const FEM = new Set(['foto', 'fotos', 'mano', 'manos', 'moto', 'motos', 'radio'])
const MASC = new Set(['día', 'días', 'mapa', 'mapas', 'problema', 'problemas', 'sistema', 'sistemas', 'programa', 'programas', 'tema', 'temas', 'idioma', 'clima'])

const isFem = (w: string) => FEM.has(w) || (!MASC.has(w) && /(a|as|ión|iones|dad|dades|tud|tudes)$/.test(w))
const isPlural = (w: string) => /s$/.test(w) && !/(mes|lunes|martes|miércoles|jueves|viernes|crisis|análisis)$/.test(w)

/** Gender and number of a noun phrase, from its article or, without one, from its head noun(s). */
export function formOf(phrase: string): Form {
  const words = phrase.trim().toLowerCase().split(/\s+/)
  if (/^(si|qué|dónde|cuál|cuáles|cómo|cuándo|cuánto|cuántos|cuánta|cuántas|quién|quiénes)$/.test(words[0])) return 'pregunta'
  if (words[0] === 'que') return 'que'
  if (ARTICLE[words[0]]) return ARTICLE[words[0]]
  // «Arcilla y esmaltes»: two nouns joined before any «de/para/a …» make a plural, masculine if either is.
  const head = phrase.trim().toLowerCase().split(/\s+(?:de|del|para|a|al|con|en|sin|sobre)\s+/)[0]
  const parts = head.split(/\s+y\s+/).map((p) => p.split(/\s+/).find((w) => !NUMBERS.has(w)) ?? p)
  if (parts.length > 1) return { fem: parts.every(isFem), plural: true }
  const first = words[0]
  const noun = NUMBERS.has(first) ? (words[1] ?? first) : first
  return { fem: isFem(noun), plural: NUMBERS.has(first) || isPlural(noun) }
}

/** «terminado» agreed: terminada, terminados, terminadas. */
const agree = (participle: string, a: Agreement) => participle.replace(/o$/, '') + (a.fem ? 'a' : 'o') + (a.plural ? 's' : '')

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A deliverable as it should read. Returns the literal itself when it does not follow the pattern. */
export function legibleDeliverable(literal: string): string {
  const m = /^(.+?)\s+listo$/.exec(literal.trim())
  if (!m) return literal
  const obj = m[1]
  const f = formOf(obj)
  if (f === 'pregunta') return `Resuelto: ${lower(obj)}`
  if (f === 'que') return `Comprobado ${lower(obj)}`
  // «La lista de voluntarios lista» is correct but reads as a slip: there, «terminada».
  const word = /^(la\s+)?lista\b/i.test(obj) ? agree('terminado', f) : agree('listo', f)
  return `${upper(obj)} ${word}`
}

/** An acceptance criterion as it should read. Returns the literal itself when it does not follow the pattern. */
export function legibleAcceptance(literal: string): string {
  const m = /^Queda hecho cuando (.+?) está (terminado|decidido) y anotado\.?$/.exec(literal.trim())
  if (!m) return literal
  const [, obj, verb] = m
  const f = formOf(obj)
  if (f === 'pregunta') return `Queda hecho cuando se ha ${verb === 'decidido' ? 'decidido' : 'resuelto'} y anotado ${lower(obj)}.`
  if (f === 'que') return `Queda hecho cuando se ha comprobado y anotado ${lower(obj)}.`
  return `Queda hecho cuando ${lower(obj)} ${f.plural ? 'están' : 'está'} ${agree(verb, f)} y ${agree('anotado', f)}.`
}

/** Whether a readable version differs from the dossier's words (to say so on screen). */
export const adjusted = (literal: string, shown: string) => literal.trim().replace(/\.$/, '') !== shown.trim().replace(/\.$/, '')
