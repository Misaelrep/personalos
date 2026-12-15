import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Tone } from './presets'
import './metal.css'

/**
 * SILVER FLOW · liquid metal, ELYUM's shared background (P90-1B, from the approved prototype e8c771b,
 * prototipo/metal-liquido.tsx, finish B «metal líquido», reading level «limpio»).
 *
 * A small WebGL shader draws a living platinum surface under the whole interface. No video, no images.
 * It lives inside the shared atmosphere (Atmosphere.tsx), below its halos, particles and every screen,
 * and it never takes a touch: the layer has no pointer events.
 *
 * Energy (iPhone, installed app):
 *  - drawn at half the screen's CSS resolution (the surface is soft; the browser scales it up),
 *    at most 30 frames per second, with a low-power context;
 *  - paused while the page is hidden;
 *  - one still frame when movement is not «completo» (ELYUM's «sutil» and «reducido», and the
 *    system's reduced-motion setting, which selects «reducido»).
 * If WebGL is not available, the CSS pearl underneath (metal.css) stays: a static fallback.
 *
 * SEMANA (audit of 5d3b4af, point 4): once the week covers HOY (`data-semana-cover`), HOY's halos and
 * light stay hidden as before, but the metal shows under the week's translucent ivory ground (metal.css).
 * The week speaks dark ink on light at any hour, so under it the metal is always the light tone, switched
 * without easing at the moments the week fully covers HOY and leaves it, so the switch is never seen.
 *
 * Legibility: in the light tone the surface never goes darker than a light silver (the prototype's
 * «floor») and reflections calm down in the upper, reading part of the screen. In ELYUM's deep tone
 * (evening, Focus) the same surface is laid over the preset's deep ground, very low, so the halos and
 * the light text keep their contrast.
 */

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`

// The prototype's shader (finish B), plus uDeep / uBase for ELYUM's deep tone.
const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uWave;     // how liquid the surface is
uniform float uIri;      // iridescence (lavender, cold blue, pale pink)
uniform float uContrast; // depth of the metal shading
uniform float uVeil;     // lightening for reading
uniform float uGloss;    // sharpness of the white reflections
uniform float uFloor;    // the darkest the metal may get (legibility)
uniform float uRead;     // calmer reflections in the upper, reading area
uniform float uDeep;     // 0 light tone · 1 deep tone
uniform vec3 uBase;      // the atmosphere's ground colour (deep tone)

float h(vec2 p, float t){
  vec2 q = p;
  q += uWave * 0.55 * vec2(sin(q.y * 1.6 + t * 0.55), sin(q.x * 1.3 - t * 0.45));
  q += uWave * 0.28 * vec2(sin(q.y * 2.9 - t * 0.35 + 1.3), sin(q.x * 2.5 + t * 0.40 + 0.7));
  return sin(q.x * 1.25 + q.y * 0.85) * 0.6 + sin(-q.x * 0.7 + q.y * 2.1 + 1.7) * 0.4;
}

vec3 tint(float f){
  vec3 lav = vec3(0.86, 0.82, 0.97);
  vec3 blu = vec3(0.80, 0.88, 0.98);
  vec3 pnk = vec3(0.98, 0.87, 0.90);
  f = fract(f) * 3.0;
  if (f < 1.0) return mix(lav, blu, smoothstep(0.0, 1.0, f));
  if (f < 2.0) return mix(blu, pnk, smoothstep(1.0, 2.0, f));
  return mix(pnk, lav, smoothstep(2.0, 3.0, f));
}

void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y * 2.4;
  p = mat2(0.8, -0.6, 0.6, 0.8) * p;
  float t = uTime;
  float e = 0.012;
  float c = h(p, t);
  float dx = h(p + vec2(e, 0.0), t) - c;
  float dy = h(p + vec2(0.0, e), t) - c;
  vec3 n = normalize(vec3(-dx / e * 0.42, -dy / e * 0.42, 1.0));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L = normalize(vec3(0.5, 0.7, 0.55));
  vec3 R = reflect(-V, n);

  float sky = smoothstep(-0.65, 0.9, R.y * 0.75 + R.x * 0.35);
  float box2 = smoothstep(0.15, 0.75, -R.x * 0.8 + R.y * 0.25);
  vec3 env = mix(vec3(0.765, 0.77, 0.815), vec3(0.985, 0.985, 0.996), sky);
  env = mix(env, vec3(0.90, 0.905, 0.935), box2 * 0.38);
  float diff = clamp(dot(n, L), 0.0, 1.0);
  float rl = clamp(dot(reflect(-L, n), V), 0.0, 1.0);
  float spec = pow(rl, uGloss);
  float sheen = pow(rl, 3.2);
  float band = pow(1.0 - abs(sin(c * 2.2 + t * 0.10)), 3.5);
  float flow = pow(1.0 - abs(sin(c * 3.0 + t * 0.16)), 12.0);
  float read = 1.0 - uRead * smoothstep(0.38, 0.8, gl_FragCoord.y / uRes.y);

  vec3 col = env * 0.78 + vec3(0.88, 0.89, 0.92) * diff * 0.22;
  float ang = dot(n, V);
  vec3 film = tint(ang * 1.4 + c * 0.22 + t * 0.025);
  col = mix(col, col * film * 1.10, uIri * (1.1 - ang * 0.55) * (0.65 + 0.35 * sin(c * 2.0 + t * 0.2)));
  col += vec3(1.0) * (spec * 0.62 * read + sheen * 0.15 + band * 0.06 * uWave + flow * 0.32 * uWave * read);
  col *= 0.915 + 0.085 * sky;
  col *= 0.965 + 0.07 * smoothstep(-0.8, 0.8, c);
  col *= vec3(1.012, 0.992, 1.024);
  col = mix(col, col * vec3(1.035, 0.985, 0.992), (1.0 - smoothstep(0.0, 0.5, gl_FragCoord.y / uRes.y)) * 0.75);

  col = mix(vec3(0.90, 0.905, 0.93), col, uContrast);
  col = mix(col, vec3(0.955, 0.957, 0.968), uVeil);
  col = 0.5 * (col + vec3(uFloor) + sqrt((col - vec3(uFloor)) * (col - vec3(uFloor)) + 0.006));
  col = min(col, vec3(1.0));

  // Deep tone: the same folds and reflections, laid low over the atmosphere's dark ground.
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 deep = uBase * (0.78 + (lum - 0.86) * 2.6) + (col - vec3(lum)) * 0.22 + vec3(0.55, 0.65, 0.85) * spec * 0.05 * read;
  gl_FragColor = vec4(mix(col, max(deep, vec3(0.0)), uDeep), 1.0);
}
`

/** Finish B (liquid metal) and reading level «limpio» of the prototype: a lighter, sober platinum. */
const FINISH = { wave: 1.0, iri: 0.5, contrast: 1.0, gloss: 26, speed: 0.56 }
const LEVEL = { veil: 0.34, speed: 0.55, floor: 0.75, read: 0.55 }
/** Under SEMANA: a paler pearl (more veil, a lighter floor), so the week's ink keeps the contrast it had on ivory. */
const WEEK = { veil: 0.52, floor: 0.88 }

const rgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return [0.03, 0.1, 0.2]
  const n = parseInt(m[1], 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

type MetalWindow = Window & { __metalFrames?: number; __metalSeek?: (t: number) => void }

/** Whether SEMANA fully covers HOY's atmosphere (the attribute SEMANA sets; read only, never written here). */
const coverSubscribe = (cb: () => void) => {
  const watch = new MutationObserver(cb)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-semana-cover'] })
  return () => watch.disconnect()
}
const coverNow = () => document.documentElement.hasAttribute('data-semana-cover')
const useWeekCover = () => useSyncExternalStore(coverSubscribe, coverNow, () => false)

export function MetalLiquido({ tone: atmosphereTone, base, still }: { tone: Tone; base: string; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const week = useWeekCover()
  // Under SEMANA the metal is always light: the week's own tone, whatever the hour.
  const tone: Tone = week ? 'light' : atmosphereTone
  // Read by the running loop without restarting it.
  const live = useRef({ tone, base, still, week })
  live.current = { tone, base, still, week }
  const kick = useRef<() => void>(() => {})
  // Entering or leaving the week's cover changes the tone at once: it happens under an opaque screen.
  const snap = useRef(false)
  const lastWeek = useRef(week)
  if (lastWeek.current !== week) {
    lastWeek.current = week
    snap.current = true
  }

  useEffect(() => {
    const cv = canvas.current
    let gl: WebGLRenderingContext | null = null
    try {
      gl = cv?.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false, depth: false, stencil: false }) ?? null
    } catch {
      gl = null
    }
    if (!cv || !gl) return
    const g = gl
    const sh = (type: number, src: string) => {
      const s = g.createShader(type)!
      g.shaderSource(s, src)
      g.compileShader(s)
      return s
    }
    const prog = g.createProgram()!
    g.attachShader(prog, sh(g.VERTEX_SHADER, VERT))
    g.attachShader(prog, sh(g.FRAGMENT_SHADER, FRAG))
    g.linkProgram(prog)
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return
    g.useProgram(prog)
    const buf = g.createBuffer()
    g.bindBuffer(g.ARRAY_BUFFER, buf)
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW)
    const loc = g.getAttribLocation(prog, 'a')
    g.enableVertexAttribArray(loc)
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0)
    const u = (n: string) => g.getUniformLocation(prog, n)
    const U = { res: u('uRes'), time: u('uTime'), wave: u('uWave'), iri: u('uIri'), contrast: u('uContrast'), veil: u('uVeil'), gloss: u('uGloss'), floor: u('uFloor'), read: u('uRead'), deep: u('uDeep'), base: u('uBase') }
    g.uniform1f(U.wave, FINISH.wave)
    g.uniform1f(U.iri, FINISH.iri)
    g.uniform1f(U.contrast, FINISH.contrast)
    g.uniform1f(U.gloss, FINISH.gloss)
    g.uniform1f(U.read, LEVEL.read)

    const size = () => {
      const w = Math.max(1, Math.round(window.innerWidth * 0.5))
      const h = Math.max(1, Math.round(window.innerHeight * 0.5))
      if (cv.width !== w || cv.height !== h) {
        cv.width = w
        cv.height = h
        g.viewport(0, 0, w, h)
      }
    }
    // Surface time advances only while it moves, so a pause never jumps.
    let surface = 7.5
    // The tone eases between light and deep like the atmosphere's own colours (≈ 1,8 s), never with a cut.
    let deep = live.current.tone === 'deep' ? 1 : 0
    let ground = rgb(live.current.base)
    let last = performance.now()
    let raf = 0
    let lastDraw = 0
    const draw = () => {
      size()
      g.uniform2f(U.res, cv.width, cv.height)
      g.uniform1f(U.time, surface)
      g.uniform1f(U.deep, deep)
      g.uniform1f(U.veil, live.current.week ? WEEK.veil : LEVEL.veil)
      g.uniform1f(U.floor, live.current.week ? WEEK.floor : LEVEL.floor)
      g.uniform3f(U.base, ground[0], ground[1], ground[2])
      g.drawArrays(g.TRIANGLES, 0, 3)
      const w = window as MetalWindow
      w.__metalFrames = (w.__metalFrames ?? 0) + 1
    }
    const easing = () => {
      const target = live.current.tone === 'deep' ? 1 : 0
      const goal = rgb(live.current.base)
      return Math.abs(deep - target) > 0.002 || goal.some((v, i) => Math.abs(v - ground[i]) > 0.002)
    }
    const moving = () => !live.current.still && !document.hidden
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (document.hidden) return
      const turning = easing()
      if (!moving() && !turning) return
      if (moving()) surface += dt * FINISH.speed * LEVEL.speed
      if (turning) {
        const k = live.current.still ? 1 : Math.min(1, dt / 0.6)
        const target = live.current.tone === 'deep' ? 1 : 0
        const goal = rgb(live.current.base)
        deep += (target - deep) * k
        ground = ground.map((v, i) => v + (goal[i] - v) * k) as [number, number, number]
      }
      if (now - lastDraw >= 33 || !moving()) {
        lastDraw = now
        draw()
      }
      raf = requestAnimationFrame(tick)
    }
    const start = () => {
      if (live.current.still || snap.current) {
        snap.current = false
        deep = live.current.tone === 'deep' ? 1 : 0
        ground = rgb(live.current.base)
      }
      draw()
      if (!raf && (moving() || easing())) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    kick.current = start
    // Test hook: the surface at a given moment of its movement (used by the contrast check).
    ;(window as MetalWindow).__metalSeek = (t: number) => {
      surface = t
      draw()
    }
    document.addEventListener('visibilitychange', start)
    window.addEventListener('resize', start)
    start()
    cv.dataset.webgl = 'true'
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', start)
      window.removeEventListener('resize', start)
      delete cv.dataset.webgl
    }
  }, [])

  useEffect(() => kick.current(), [tone, base, still, week])

  return (
    <div aria-hidden className="atmo-metal" data-tone={tone} data-still={still ? 'true' : 'false'} data-week={week ? 'true' : 'false'} data-testid="metal">
      <canvas ref={canvas} className="atmo-metal-canvas" />
    </div>
  )
}
