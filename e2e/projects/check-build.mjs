#!/usr/bin/env node
// P2-R1.4 · What each build contains. Builds production and preview into temporary folders and checks:
//  - production: no test page, and NO JavaScript file (entry or separate chunk) holds the synthetic tools,
//    the synthetic dossiers, the iPhone check or the lab;
//  - preview: the test page exists and the tools live only in its own chunk, not in what ELYUM loads.
//   node e2e/projects/check-build.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(new URL('../..', import.meta.url).pathname)
// Text that only the test tools, the synthetic dossiers, the iPhone check or the lab contain.
const MARKERS = ['Cargar datos sintéticos', 'Copiar aquí PROYECTOS', 'Borrar el almacén de prueba', 'HUERTO DE PRUEBA', 'TALLER DE PRUEBA', 'DOSSIER_SINTETICO', 'Huerto de prueba', 'Prueba del iPhone', 'elyum:prueba-p4a', 'elyum:prueba-p2r1:', 'Prueba · datos sintéticos', 'Laboratorio local', 'elyum:lab:p2r1', 'operational.html', 'Demostración E1', 'Huerto comunitario', 'Demostración P90-1', 'Preparar el terreno', 'Sugerencia simulada', 'Simulación · Grok', 'Abrir el huerto con los vecinos', 'Aprobación simulada']
const results = []
const check = (name, ok, detail = '') => {
  results.push(ok)
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`)
}
const work = mkdtempSync(join(tmpdir(), 'p2r14-builds-'))
const build = (env) => {
  const out = join(work, env)
  execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { cwd: ROOT, env: { ...process.env, VERCEL_ENV: env }, stdio: 'ignore' })
  return out
}
const jsFiles = (dir) => readdirSync(join(dir, 'assets')).filter((f) => f.endsWith('.js'))
const found = (dir, files, markers = MARKERS) => markers.filter((m) => files.some((f) => readFileSync(join(dir, 'assets', f), 'utf8').includes(m)))
const loadedBy = (dir, html) => [...readFileSync(join(dir, html), 'utf8').matchAll(/assets\/([^"]+\.js)/g)].map((m) => m[1])

try {
  const prod = build('production')
  const pFiles = jsFiles(prod)
  check('production: no test page', !existsSync(join(prod, 'proyectos.html')))
  check('production: no E1 demonstration page', !existsSync(join(prod, 'demo-e1.html')))
  check('production: no P90-1 demonstration page', !existsSync(join(prod, 'demo-p90.html')))
  const pHits = found(prod, pFiles)
  check(`production: none of the ${pFiles.length} JavaScript files holds test-only code`, pHits.length === 0, pHits.length ? pHits.join(', ') : pFiles.join(', '))
  check('production: ELYUM still has Recuperar on PROYECTOS', pFiles.some((f) => readFileSync(join(prod, 'assets', f), 'utf8').includes('tus datos de PROYECTOS')))
  // P90-1 · The read-only orientation layer IS part of ELYUM's PROYECTOS (its screens, not its demonstration data).
  check('production: ELYUM has the P90-1 map, reading card and proposed period', ['Mapa del proyecto', 'Qué necesito resolver ahora', 'Periodo propuesto'].every((m) => pFiles.some((f) => readFileSync(join(prod, 'assets', f), 'utf8').includes(m))))

  // P90-1B · IBM Plex Sans + Mono travel with the build (six local WOFF2 files), referenced from ELYUM's own
  // CSS, never from an external font service.
  const assets = readdirSync(join(prod, 'assets'))
  const plex = assets.filter((f) => /^ibm-plex-(sans|mono)-latin-[456]00-normal.*\.woff2$/.test(f))
  check('production: the six IBM Plex WOFF2 files are emitted locally', plex.length === 6, plex.join(', '))
  const css = assets.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(prod, 'assets', f), 'utf8')).join('\n')
  check('production: the CSS points to those local font files', plex.every((f) => css.includes(f)))
  check('production: no external font service in CSS or HTML', !/fonts\.(googleapis|gstatic)\.com|https?:\/\/[^)"']*\.woff2/.test(css + readFileSync(join(prod, 'index.html'), 'utf8')))
  check('production: ELYUM has the P90-1B platinum layer', css.includes('proyectos-platino') && pFiles.some((f) => readFileSync(join(prod, 'assets', f), 'utf8').includes('proyectos-platino')))

  // Silver Flow · the liquid metal is ELYUM's shared background: its shader is in what ELYUM loads.
  check('production: ELYUM carries the shared liquid-metal background', pFiles.some((f) => readFileSync(join(prod, 'assets', f), 'utf8').includes('uDeep')) && css.includes('atmo-metal'))

  // The 90-day sprint inside ELYUM: read-only scenes, with no simulated AI and no (simulated) approval.
  check('production: ELYUM has the read-only design of the 90-day sprint', ['Ver el diseño del sprint', 'no hay ningún sprint en tus datos'].every((m) => pFiles.some((f) => readFileSync(join(prod, 'assets', f), 'utf8').includes(m))))

  const prev = build('preview')
  check('preview: the test page exists', existsSync(join(prev, 'proyectos.html')))
  check('preview: the E1 demonstration page exists', existsSync(join(prev, 'demo-e1.html')))
  const demo = found(prev, loadedBy(prev, 'demo-e1.html'))
  check('preview: the demonstration carries its invented projects', demo.includes('Demostración E1') && demo.includes('Huerto comunitario'), demo.join(', '))
  check('preview: the P90-1 demonstration page exists', existsSync(join(prev, 'demo-p90.html')))
  const demoP90 = found(prev, loadedBy(prev, 'demo-p90.html'))
  check('preview: the P90-1 demonstration carries its invented projects and areas', demoP90.includes('Demostración P90-1') && demoP90.includes('Huerto comunitario') && demoP90.includes('Preparar el terreno'), demoP90.join(', '))
  check('preview: the P90-1 demonstration carries the interactive sprint, its simulated proposals and its simulated approval', ['Sugerencia simulada', 'Abrir el huerto con los vecinos', 'Aprobación simulada'].every((m) => demoP90.includes(m)), demoP90.join(', '))
  const elyum = loadedBy(prev, 'index.html')
  const page = loadedBy(prev, 'proyectos.html')
  // In preview the engine (store/restore.ts, unchanged) sits in a chunk shared by both pages, with its
  // SANDBOX_PREFIX constant: a name, not test code. Production does not have it (checked above).
  const eHits = found(prev, elyum, MARKERS.filter((m) => m !== 'elyum:prueba-p2r1:'))
  check('preview: what ELYUM loads holds no test-only code', eHits.length === 0, eHits.length ? eHits.join(', ') : elyum.join(', '))
  const tHits = found(prev, page)
  check('preview: the test page carries the tools, the synthetic dossiers and the iPhone check', ['Cargar datos sintéticos', 'HUERTO DE PRUEBA', 'Prueba del iPhone'].every((m) => tHits.includes(m)), page.join(', '))
  check('preview: the lab is not built (development only)', !tHits.includes('Laboratorio local') && !tHits.includes('elyum:lab:p2r1'))
} catch (e) {
  check('run finished', false, e instanceof Error ? e.message : String(e))
} finally {
  rmSync(work, { recursive: true, force: true })
}
console.log(`\n${results.filter(Boolean).length}/${results.length} comprobaciones de los builds`)
process.exit(results.every(Boolean) ? 0 : 1)
