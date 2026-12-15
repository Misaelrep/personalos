#!/usr/bin/env node
// Scope guard for the PROYECTOS packages: fails if a branch changes anything outside what its package was approved to touch.
//   node scripts/check-scope.mjs p2            (compares against main, committed + uncommitted changes)
//   node scripts/check-scope.mjs p1 origin/main
import { execSync } from 'node:child_process'

const SHARED = ['docs/proyectos/', 'scripts/check-scope.mjs']
const ALLOWED = {
  // P2 · Copias de seguridad: its own modules plus the approved core touch points (E3/E4/E8).
  p2: ['src/features/backup/', 'src/features/system/', 'src/App.tsx', 'src/layout/sections.ts', 'src/pwa/moment.ts', 'README.md', ...SHARED],
  // P1 · Modelo de PROYECTOS: pure domain only. No navigation, HOY, FOCUS, SEMANA or APRENDER.
  p1: ['src/features/projects/', ...SHARED],
  // P3 · Almacén e importación de PROYECTOS: its own module and its browser test harness. No navigation yet.
  p3: ['src/features/projects/', 'e2e/projects/', ...SHARED],
  // P4a · Pantallas de PROYECTOS en su página de prueba (proyectos.html); vite.config.ts solo con aprobación. Sin navegación (P4c).
  p4a: ['src/features/projects/', 'e2e/projects/', 'proyectos.html', 'vite.config.ts', ...SHARED],
  // P4b · Operaciones y revisión semanal, en la misma página de prueba. Sin navegación (P4c) ni cambios de config.
  p4b: ['src/features/projects/', 'e2e/projects/', ...SHARED],
  // P4c · Integración en el menú de ELYUM (sin merge): PROYECTOS aceptado (P1–P4b) + navegación. Sin P2-R1 ni P2-E.
  // NavRail.tsx: solo la distribución de la barra inferior (autorizado el 25/10).
  p4c: ['src/features/projects/', 'e2e/projects/', 'proyectos.html', 'vite.config.ts', 'src/App.tsx', 'src/layout/sections.ts', 'src/layout/NavRail.tsx', ...SHARED],
  // P2-R1 · Recuperación de PROYECTOS desde una copia exportada, solo en su módulo y la página de prueba. Sin P2-R global ni navegación.
  p2r1: ['src/features/projects/', 'e2e/projects/', ...SHARED],
  // P2-R1.2 · Correcciones H01–H04 de la auditoría de P2-R1: mismo alcance que P2-R1.
  p2r12: ['src/features/projects/', 'e2e/projects/', ...SHARED],
  // P2-R1.4 · Recuperar dentro de PROYECTOS sobre su almacén operativo: solo la interfaz y sus pruebas. El motor
  // (store/*.ts) no cambia: se comprueba aparte. Más la página de estado de la wiki.
  p2r14: ['src/features/projects/', 'e2e/projects/', '02-DOCS/wiki/proyectos/estado.md', ...SHARED],
  // P90-1 · Capa de orientación de solo lectura, sobre E1 (compárese con la cabeza del PR #8: c49329e). Solo
  // estas pantallas y su demostración: el motor (domain/), el almacén (store/), la importación (import/),
  // attention.ts, view.ts y TaskView.tsx no cambian.
  p901: [
    'src/features/projects/ui/orientacion.ts',
    'src/features/projects/ui/OrientationParts.tsx',
    'src/features/projects/ui/MapView.tsx',
    'src/features/projects/ui/ReadingView.tsx',
    'src/features/projects/ui/Overview.tsx',
    'src/features/projects/ui/ProjectView.tsx',
    'src/features/projects/ui/ProjectsApp.tsx',
    'src/features/projects/demo/p90.tsx',
    'src/features/projects/demo/p90-data.ts',
    'src/features/projects/orientacion.test.ts',
    'e2e/projects/check-build.mjs',
    'demo-p90.html',
    'vite.config.ts',
    ...SHARED,
  ],
  // P90-1B · Primera versión visual (Silver Flow, Orb Experience, Floating Platinum, IBM Plex) sobre P90-1
  // (main 07a68d1). Solo presentación: orientacion.ts, attention.ts, view.ts, TaskView.tsx, domain/,
  // store/ e import/ no cambian, ni la lógica ni los datos de la demostración (p90-data.ts).
  p901b: [
    'src/features/projects/ui/visual/',
    'src/features/projects/ui/fuentes/',
    'src/features/projects/ui/platino.css',
    'src/features/projects/ui/OrientationParts.tsx',
    'src/features/projects/ui/MapView.tsx',
    'src/features/projects/ui/ReadingView.tsx',
    'src/features/projects/ui/Overview.tsx',
    'src/features/projects/ui/ProjectView.tsx',
    'src/features/projects/ui/ProjectsApp.tsx',
    'src/features/projects/ui/parts.tsx',
    'src/features/projects/demo/p90.tsx',
    'e2e/projects/check-build.mjs',
    // The 90-day sprint design (same widening): read-only scenes in ELYUM, the interactive walk in the demo only.
    'src/features/projects/ui/sprint/',
    'src/features/projects/demo/sprint/',
    'src/features/projects/sprint.test.ts',
    // Silver Flow as ELYUM's shared background (Misael widened the scope, 15 dic 2026): the shared
    // atmosphere only, never the logic of HOY, SEMANA, FOCUS or APRENDER.
    'src/atmosphere/Atmosphere.tsx',
    'src/atmosphere/MetalLiquido.tsx',
    'src/atmosphere/metal.css',
    ...SHARED,
  ],
}
// Never, in any package of PROYECTOS.
const FORBIDDEN = ['src/features/learn/', 'src/data/routine/', 'src/state/', 'src/domain/', 'src/features/focus/', 'src/features/week/', 'src/features/today/', 'src/features/dayscape/', 'src/features/entry/']

const [pkg, base = 'main'] = process.argv.slice(2)
if (!ALLOWED[pkg]) {
  console.error(`Paquete desconocido: ${pkg}. Usa: ${Object.keys(ALLOWED).join(', ')}`)
  process.exit(2)
}
const sh = (cmd) => execSync(cmd, { encoding: 'utf8' }).split('\n').filter(Boolean)
const files = [...new Set([...sh(`git diff --name-only ${base}...HEAD`), ...sh('git diff --name-only HEAD'), ...sh('git ls-files --others --exclude-standard')])].sort()
const inside = (f, list) => list.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p))
const forbidden = files.filter((f) => inside(f, FORBIDDEN))
const outside = files.filter((f) => !inside(f, ALLOWED[pkg]))

console.log(`${pkg}: ${files.length} archivos cambiados frente a ${base}`)
for (const f of files) console.log(`  ${inside(f, ALLOWED[pkg]) ? '✓' : '✗'} ${f}`)
if (forbidden.length || outside.length) {
  if (forbidden.length) console.error(`\nPROHIBIDO (núcleo o APRENDER): ${forbidden.join(', ')}`)
  if (outside.length) console.error(`\nFuera del alcance aprobado de ${pkg}: ${outside.join(', ')}`)
  process.exit(1)
}
console.log('\nAlcance correcto.')
