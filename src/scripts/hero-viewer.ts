import * as THREE from 'three'

interface PartDef {
  id: string
  name: string
  desc: string
  offset: [number, number, number]
  turn?: [number, number, number]
  anchor: [number, number, number]
  delay: number
  group: THREE.Group
  materials: THREE.MeshStandardMaterial[]
  origEmissive: THREE.Color[]
  origEmissiveInt: number[]
  origOpacity: number[]
  origTransparent: boolean[]
}

const HIGHLIGHT = new THREE.Color('#3f63ff')
const smooth = (x: number) => x * x * (3 - 2 * x)
const damp = (a: number, b: number, lambda: number, dt: number) => THREE.MathUtils.damp(a, b, lambda, dt)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

// Procedural textures
const textureCache = new Map<string, THREE.Texture>()
function canvasTexture(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srgb = false) {
  const hit = textureCache.get(key)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  textureCache.set(key, t)
  return t
}

const brushedTexture = () =>
  canvasTexture('brushed', 512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#7a7a7a'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      const v = 95 + Math.random() * 90
      ctx.fillStyle = `rgba(${v},${v},${v},${0.18 + Math.random() * 0.25})`
      ctx.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 160, 1)
    }
  })

const knurlTexture = () =>
  canvasTexture('knurl', 256, 16, (ctx, w, h) => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 4) {
      const g = ctx.createLinearGradient(x, 0, x + 4, 0)
      g.addColorStop(0, '#000')
      g.addColorStop(0.5, '#fff')
      g.addColorStop(1, '#000')
      ctx.fillStyle = g
      ctx.fillRect(x, 0, 4, h)
    }
  })

const pcbTexture = () =>
  canvasTexture('pcb', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#123a2c'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(210,180,90,.55)'
    ctx.lineWidth = 3
    for (let i = 0; i < 60; i++) {
      let x = Math.random() * w
      let y = Math.random() * h
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let k = 0; k < 4; k++) {
        if (Math.random() < 0.5) x += (Math.random() - 0.5) * 180
        else y += (Math.random() - 0.5) * 180
        ctx.lineTo(x, y)
      }
      ctx.stroke()
      ctx.fillStyle = 'rgba(225,195,110,.9)'
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  }, true)

// Geometries
function lathe(profile: [number, number][], segments = 96) {
  let area = 0
  for (let i = 0; i < profile.length; i++) {
    const [x0, y0] = profile[i]
    const [x1, y1] = profile[(i + 1) % profile.length]
    area += x0 * y1 - x1 * y0
  }
  const sign = area > 0 ? 1 : -1
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  let total = 0
  for (let i = 0; i < profile.length - 1; i++) total += Math.hypot(profile[i + 1][0] - profile[i][0], profile[i + 1][1] - profile[i][1])
  let run = 0
  for (let i = 0; i < profile.length - 1; i++) {
    const [r0, y0] = profile[i]
    const [r1, y1] = profile[i + 1]
    const dx = r1 - r0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy)
    if (len < 1e-6) continue
    const nr = (sign * dy) / len
    const ny = (-sign * dx) / len
    const base = pos.length / 3
    for (let j = 0; j <= segments; j++) {
      const t = (j / segments) * Math.PI * 2
      const c = Math.cos(t)
      const s2 = Math.sin(t)
      pos.push(r0 * s2, y0, r0 * c, r1 * s2, y1, r1 * c)
      nor.push(nr * s2, ny, nr * c, nr * s2, ny, nr * c)
      uv.push(j / segments, run / total, j / segments, (run + len) / total)
    }
    for (let j = 0; j < segments; j++) {
      const a = base + j * 2
      const b = a + 1
      const c2 = a + 2
      const d = a + 3
      if (sign > 0) idx.push(a, c2, b, b, c2, d)
      else idx.push(a, b, c2, b, d, c2)
    }
    run += len
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

function threadProfile(r: number, depth: number, y0: number, y1: number, pitch: number): [number, number][] {
  const out: [number, number][] = []
  for (let y = y0; y < y1 - pitch * 0.5; y += pitch) {
    out.push([r, y], [r - depth, y + pitch * 0.35], [r - depth, y + pitch * 0.55], [r, y + pitch * 0.9])
  }
  return out
}

function tube(points: [number, number, number][], radius: number, segments = 80, radial = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return new THREE.TubeGeometry(curve, segments, radius, radial, false)
}

function createMaterials() {
  const brushed = brushedTexture()
  const knurl = knurlTexture()
  const stainless = new THREE.MeshPhysicalMaterial({
    color: '#c9ccd1',
    metalness: 1,
    roughness: 0.28,
    roughnessMap: brushed,
    clearcoat: 0.15,
    clearcoatRoughness: 0.35,
    envMapIntensity: 1.15,
  })
  const stainlessPolished = new THREE.MeshPhysicalMaterial({ color: '#dfe2e6', metalness: 1, roughness: 0.12, envMapIntensity: 1.3 })
  const knurled = new THREE.MeshPhysicalMaterial({ color: '#b9bcc2', metalness: 1, roughness: 0.38, bumpMap: knurl, bumpScale: 3 })
  knurl.repeat.set(10, 1)
  const anodisedDark = new THREE.MeshPhysicalMaterial({ color: '#2a2f3a', metalness: 0.75, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.4 })
  const anodisedBlue = new THREE.MeshPhysicalMaterial({ color: '#23356f', metalness: 0.6, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 })
  const plasticBlack = new THREE.MeshPhysicalMaterial({ color: '#16181d', metalness: 0, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.6, side: THREE.DoubleSide })
  const cableGrey = new THREE.MeshStandardMaterial({ color: '#8c929c', metalness: 0, roughness: 0.6 })
  const irLens = new THREE.MeshPhysicalMaterial({
    color: '#1b2236',
    metalness: 0.2,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    iridescence: 0.85,
    iridescenceIOR: 1.7,
    iridescenceThicknessRange: [250, 650],
    envMapIntensity: 2.2,
  })
  const pcb = new THREE.MeshStandardMaterial({ map: pcbTexture(), metalness: 0.25, roughness: 0.55 })
  const chip = new THREE.MeshStandardMaterial({ color: '#202227', metalness: 0.3, roughness: 0.45 })
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e0b864', metalness: 1, roughness: 0.25 })

  return { stainless, stainlessPolished, knurled, anodisedDark, anodisedBlue, plasticBlack, cableGrey, irLens, pcb, chip, gold }
}

function initHeroViewer() {
  const container = document.querySelector('[data-hero-viewer]') as HTMLElement
  if (!container) return

  // Check WebGL support
  try {
    const canvasTest = document.createElement('canvas')
    const glTest = canvasTest.getContext('webgl') || canvasTest.getContext('experimental-webgl')
    if (!glTest) return
  } catch (e) {
    return
  }

  const poster = container.querySelector('[data-hero-poster]') as HTMLElement

  // Load localized strings
  let V: any = {
    tag: 'Conceptual 3D model',
    note: "Conceptual 3D illustration of a typical instrument of this type. It is not a model of a specific manufacturer's product, and the internal components shown are typical, not manufacturer-verified.",
    controls: '3D viewer controls',
    drag: 'Drag to rotate',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    reset: 'Reset view',
    explode: 'Exploded view',
    reassemble: 'Reassemble instrument',
    full: 'Full-screen inspection',
    exitFull: 'Exit full screen',
    closeDetails: 'Close component details',
    typical: 'Typical component of this type of instrument, shown for illustration. Not a manufacturer drawing.',
    components: 'Components',
    details: 'component details',
    models: {
      pyrometer: {
        name: 'Fixed infrared pyrometer',
        parts: {
          optics: { name: 'Optics', desc: 'Collects infrared energy from the target and focuses it onto the detector.' },
          bezel: { name: 'Lens retainer', desc: 'Holds the optics in position and protects the edge of the lens.' },
          sensor: { name: 'Sensing element', desc: 'The infrared detector turns the focused radiation into a small electrical signal.' },
          electronics: { name: 'Signal processing', desc: "Amplifies the detector signal, corrects it for emissivity and converts it into standard output." },
          housing: { name: 'Housing', desc: 'Protects the optics and electronics in an industrial environment.' },
          mounting: { name: 'Mounting nuts', desc: 'Lock the housing in position on its bracket.' },
          connector: { name: 'Connector & cable', desc: 'Brings power in and carries the measurement signal out.' },
        },
      },
    },
  }

  try {
    const raw = document.getElementById('viewer-strings')?.textContent
    if (raw) {
      const parsed = JSON.parse(raw)
      V = { ...V, ...parsed }
    }
  } catch (e) {}

  const pmeta = V.models?.pyrometer?.parts || {}
  const partData: { id: string; name: string; desc: string; offset: [number, number, number]; anchor: [number, number, number]; delay: number }[] = [
    { id: 'optics', name: pmeta.optics?.name || 'Optics', desc: pmeta.optics?.desc || '', offset: [0, 2.25, 0], anchor: [0, 2.6, -0.85], delay: 0 },
    { id: 'bezel', name: pmeta.bezel?.name || 'Lens retainer', desc: pmeta.bezel?.desc || '', offset: [0, 1.45, 0], anchor: [0, 2.5, -1], delay: 0.05 },
    { id: 'sensor', name: pmeta.sensor?.name || 'Sensing element', desc: pmeta.sensor?.desc || '', offset: [0, 1.05, -0.15], anchor: [0, 1.7, -0.75], delay: 0.12 },
    { id: 'electronics', name: pmeta.electronics?.name || 'Signal processing', desc: pmeta.electronics?.desc || '', offset: [0, 0.35, -0.25], anchor: [0, 0.3, -0.9], delay: 0.18 },
    { id: 'housing', name: pmeta.housing?.name || 'Housing', desc: pmeta.housing?.desc || '', offset: [0, -0.2, 1.45], anchor: [0, 0.9, 0.95], delay: 0.08 },
    { id: 'mounting', name: pmeta.mounting?.name || 'Mounting nuts', desc: pmeta.mounting?.desc || '', offset: [0, -1.95, 1.45], anchor: [0, -1.4, 2.4], delay: 0.25 },
    { id: 'connector', name: pmeta.connector?.name || 'Connector & cable', desc: pmeta.connector?.desc || '', offset: [0, -1.2, 0], anchor: [0, -3.0, -0.8], delay: 0.15 },
  ]

  // Setup Three.js scene
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, container.clientWidth / container.clientHeight, 0.1, 80)
  camera.position.set(0, 0, 9.4)

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
  renderer.setSize(container.clientWidth, container.clientHeight)
  renderer.domElement.className = '!absolute inset-0 w-full h-full'
  container.appendChild(renderer.domElement)

  // Studio lighting & Environment
  const PANELS = [
    { size: [14, 5] as [number, number], pos: [0, 9, 0] as [number, number, number], rot: [Math.PI / 2, 0, 0] as [number, number, number], day: ['#ffffff', 3.4] as [string, number], night: ['#5d74b8', 0.9] as [string, number] },
    { size: [1.4, 12] as [number, number], pos: [-8, 2, 2] as [number, number, number], rot: [0, Math.PI / 2, 0] as [number, number, number], day: ['#ffffff', 2.6] as [string, number], night: ['#3f6bff', 4.2] as [string, number] },
    { size: [1.1, 12] as [number, number], pos: [8, 1, -2] as [number, number, number], rot: [0, -Math.PI / 2, 0] as [number, number, number], day: ['#ffe8cc', 2.2] as [string, number], night: ['#22c4ff', 2.6] as [string, number] },
    { size: [12, 1.6] as [number, number], pos: [0, -1, -9] as [number, number, number], day: ['#dfe7ff', 1.4] as [string, number], night: ['#14204a', 0.8] as [string, number] },
    { size: [7, 7] as [number, number], pos: [0, 2, 10] as [number, number, number], rot: [0, Math.PI, 0] as [number, number, number], day: ['#fff7ee', 0.95] as [string, number], night: ['#18224a', 0.35] as [string, number] },
    { size: [24, 24] as [number, number], pos: [0, -4, 0] as [number, number, number], rot: [-Math.PI / 2, 0, 0] as [number, number, number], day: ['#2f2e2c', 1] as [string, number], night: ['#020308', 1] as [string, number] },
  ]
  const ROOM = { day: ['#6b6964', 0.5] as [string, number], night: ['#04060d', 1] as [string, number] }

  const envScene = new THREE.Scene()
  const roomMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide })
  envScene.add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), roomMat))
  const panelMats = PANELS.map((p) => {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...p.size), mat)
    mesh.position.set(...p.pos)
    if (p.rot) mesh.rotation.set(...p.rot)
    envScene.add(mesh)
    return mat
  })
  const pmrem = new THREE.PMREMGenerator(renderer)
  let envTarget: THREE.WebGLRenderTarget | null = null

  function mixColor(a: [string, number], b: [string, number], t: number, out: THREE.Color) {
    const ca = new THREE.Color(a[0]).multiplyScalar(a[1])
    const cb = new THREE.Color(b[0]).multiplyScalar(b[1])
    return out.copy(ca).lerp(cb, t)
  }

  function updateEnv(t: number) {
    mixColor(ROOM.day, ROOM.night, t, roomMat.color)
    PANELS.forEach((p, i) => mixColor(p.day, p.night, t, panelMats[i].color))
    const next = pmrem.fromScene(envScene, 0.035)
    scene.environment = next.texture
    envTarget?.dispose()
    envTarget = next
  }

  const hemiLight = new THREE.HemisphereLight('#ffffff', '#cfc8bc', 0.9)
  scene.add(hemiLight)
  const keyLight = new THREE.DirectionalLight('#fff3e2', 2.6)
  keyLight.position.set(5, 8, 4)
  scene.add(keyLight)
  const rimLight = new THREE.DirectionalLight('#d7e4ff', 0.9)
  rimLight.position.set(-6, 3, -6)
  scene.add(rimLight)

  // Stage ground grid shader
  const gridShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uNight;
      varying vec2 vXZ;
      float line(vec2 p, float s, float w) {
        vec2 g = abs(fract(p / s - 0.5) - 0.5) * s;
        vec2 fw = fwidth(p) * w;
        vec2 l = 1.0 - smoothstep(vec2(0.0), fw, g);
        return max(l.x, l.y);
      }
      void main() {
        float r = length(vXZ);
        float fade = smoothstep(9.0, 2.0, r);
        float minor = line(vXZ, 0.5, 1.0) * 0.45;
        float major = line(vXZ, 2.5, 1.4);
        float g = max(minor, major) * fade;
        vec3 dayCol = vec3(0.10, 0.14, 0.30);
        vec3 nightCol = vec3(0.35, 0.55, 1.0);
        vec3 col = mix(dayCol, nightCol, uNight);
        float alpha = g * mix(0.16, 0.34, uNight);
        gl_FragColor = vec4(col, alpha);
      }`,
  })
  const gridMesh = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), gridShaderMat)
  gridMesh.rotation.x = -Math.PI / 2
  gridMesh.position.y = -1.6
  gridMesh.renderOrder = -1
  scene.add(gridMesh)

  // Build Pyrometer Model
  const m = createMaterials()
  const g = {
    housing: lathe([
      [0.5, 2.3],
      [0.6, 2.3],
      [0.62, 2.27],
      [0.62, 1.98],
      [0.6, 1.96],
      [0.6, 1.88],
      [0.62, 1.86],
      [0.62, -0.35],
      ...threadProfile(0.62, 0.035, -2.2, -0.4, 0.09).reverse(),
      [0.62, -2.3],
      [0.6, -2.42],
      [0.56, -2.45],
      [0.5, -2.45],
      [0.5, 2.3],
    ]),
    bezel: lathe([
      [0.44, 2.3],
      [0.64, 2.3],
      [0.66, 2.33],
      [0.66, 2.58],
      [0.62, 2.63],
      [0.47, 2.63],
      [0.44, 2.58],
      [0.44, 2.3],
    ]),
    knurlBand: new THREE.CylinderGeometry(0.664, 0.664, 0.16, 96, 1, true),
    lensCap: new THREE.SphereGeometry(1.2, 72, 12, 0, Math.PI * 2, 0, Math.asin(0.44 / 1.2)),
    lensDisc: new THREE.CylinderGeometry(0.44, 0.44, 0.03, 72),
    spacer: lathe([
      [0.36, 2.2],
      [0.46, 2.2],
      [0.46, 2.5],
      [0.36, 2.5],
      [0.36, 2.2],
    ]),
    sensorBase: new THREE.CylinderGeometry(0.4, 0.4, 0.09, 64),
    can: lathe([[0, 0.26], [0.12, 0.26], [0.17, 0.22], [0.17, 0], [0.2, 0], [0.2, -0.04], [0, -0.04]], 48),
    canWindow: new THREE.CylinderGeometry(0.075, 0.075, 0.02, 32),
    leg: new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8),
    board: new THREE.CylinderGeometry(0.49, 0.49, 0.045, 64),
    standoff: new THREE.CylinderGeometry(0.035, 0.035, 0.62, 12),
    ic: new THREE.BoxGeometry(0.22, 0.04, 0.16),
    smd: new THREE.BoxGeometry(0.07, 0.03, 0.05),
    cap: new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16),
    nut: new THREE.CylinderGeometry(0.84, 0.84, 0.22, 6),
    nutHole: new THREE.CylinderGeometry(0.63, 0.63, 0.225, 48),
    rearCap: lathe([[0, -2.45], [0.58, -2.45], [0.6, -2.5], [0.52, -2.72], [0.3, -2.76], [0, -2.76]]),
    m12Nut: new THREE.CylinderGeometry(0.3, 0.3, 0.34, 48, 1, false),
    plug: lathe([[0, -3.1], [0.27, -3.1], [0.27, -3.38], [0.2, -3.55], [0.12, -3.6], [0, -3.6]], 48),
    cable: tube([[0, -3.55, 0], [0, -4.05, 0.05], [0, -4.5, 0.45], [0, -4.75, 1.2], [0, -4.85, 2.4]], 0.09, 80, 14),
    band: new THREE.CylinderGeometry(0.623, 0.623, 0.05, 96, 1, true),
    liner: new THREE.CylinderGeometry(0.497, 0.497, 4.7, 64, 1, true),
  }

  const pivotGroup = new THREE.Group()
  const innerGroup = new THREE.Group()
  innerGroup.rotation.x = Math.PI / 2
  innerGroup.position.z = -0.1
  pivotGroup.add(innerGroup)
  scene.add(pivotGroup)

  const parts: PartDef[] = []

  function addPart(id: string, builder: (pGroup: THREE.Group) => void) {
    const meta = partData.find((p) => p.id === id)!
    const pGroup = new THREE.Group()
    builder(pGroup)

    const mats: THREE.MeshStandardMaterial[] = []
    const em: THREE.Color[] = []
    const emi: number[] = []
    const op: number[] = []
    const tr: boolean[] = []

    pGroup.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.userData.partId = id
      const src = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      const cloned = src.map((mat) => {
        const c = (mat as THREE.MeshStandardMaterial).clone()
        mats.push(c)
        em.push(c.emissive ? c.emissive.clone() : new THREE.Color(0))
        emi.push(c.emissiveIntensity || 0)
        op.push(c.opacity)
        tr.push(c.transparent)
        return c
      })
      mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0]
    })

    innerGroup.add(pGroup)
    parts.push({
      id,
      name: meta.name,
      desc: meta.desc,
      offset: meta.offset,
      anchor: meta.anchor,
      delay: meta.delay,
      group: pGroup,
      materials: mats,
      origEmissive: em,
      origEmissiveInt: emi,
      origOpacity: op,
      origTransparent: tr,
    })
  }

  // Optics
  addPart('optics', (grp) => {
    const cap = new THREE.Mesh(g.lensCap, m.irLens)
    cap.position.y = 2.52 - 1.2 * Math.cos(Math.asin(0.44 / 1.2))
    grp.add(cap)
    const disc = new THREE.Mesh(g.lensDisc, m.irLens)
    disc.position.y = 2.5
    grp.add(disc)
    grp.add(new THREE.Mesh(g.spacer, m.anodisedDark))
  })

  // Bezel
  addPart('bezel', (grp) => {
    grp.add(new THREE.Mesh(g.bezel, m.stainlessPolished))
    const knurl = new THREE.Mesh(g.knurlBand, m.knurled)
    knurl.position.y = 2.46
    grp.add(knurl)
  })

  // Sensor
  addPart('sensor', (grp) => {
    const sub = new THREE.Group()
    sub.position.y = 1.5
    sub.add(new THREE.Mesh(g.sensorBase, m.plasticBlack))
    const canM = new THREE.Mesh(g.can, m.stainlessPolished)
    canM.position.y = 0.08
    sub.add(canM)
    const canW = new THREE.Mesh(g.canWindow, m.gold)
    canW.position.y = 0.345
    sub.add(canW)
    for (let i = 0; i < 3; i++) {
      const legM = new THREE.Mesh(g.leg, m.gold)
      legM.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.08, -0.18, Math.sin((i * Math.PI * 2) / 3) * 0.08)
      sub.add(legM)
    }
    grp.add(sub)
  })

  // Electronics
  addPart('electronics', (grp) => {
    const sub = new THREE.Group()
    sub.position.y = 0.3
    ;[-0.3, 0.3].forEach((y) => {
      const boardGrp = new THREE.Group()
      boardGrp.position.y = y
      boardGrp.add(new THREE.Mesh(g.board, m.pcb))
      const ic1 = new THREE.Mesh(g.ic, m.chip)
      ic1.position.set(-0.1, 0.04, 0.05)
      boardGrp.add(ic1)
      const ic2 = new THREE.Mesh(g.ic, m.chip)
      ic2.position.set(0.16, 0.04, -0.14)
      ic2.rotation.y = 0.6
      boardGrp.add(ic2)
      for (let i = 0; i < 6; i++) {
        const smdM = new THREE.Mesh(g.smd, i % 2 ? m.gold : m.chip)
        smdM.position.set(Math.cos(i) * 0.33, 0.035, Math.sin(i * 1.7) * 0.3)
        boardGrp.add(smdM)
      }
      const capM = new THREE.Mesh(g.cap, m.anodisedBlue)
      capM.position.set(0.26, 0.1, 0.2)
      boardGrp.add(capM)
      sub.add(boardGrp)
    })
    for (let i = 0; i < 3; i++) {
      const so = new THREE.Mesh(g.standoff, m.gold)
      so.position.set(Math.cos(i * 2.1 + 0.4) * 0.4, 0, Math.sin(i * 2.1 + 0.4) * 0.4)
      sub.add(so)
    }
    grp.add(sub)
  })

  // Housing
  addPart('housing', (grp) => {
    grp.add(new THREE.Mesh(g.housing, m.stainless))
    const linerM = new THREE.Mesh(g.liner, m.plasticBlack)
    linerM.position.y = -0.07
    grp.add(linerM)
    const bandM = new THREE.Mesh(g.band, m.anodisedDark)
    bandM.position.y = 1.92
    grp.add(bandM)
  })

  // Mounting
  addPart('mounting', (grp) => {
    ;[-1.05, -1.75].forEach((y) => {
      const nutGrp = new THREE.Group()
      nutGrp.position.y = y
      nutGrp.rotation.y = Math.PI / 6
      nutGrp.add(new THREE.Mesh(g.nut, m.stainlessPolished))
      nutGrp.add(new THREE.Mesh(g.nutHole, m.anodisedDark))
      grp.add(nutGrp)
    })
  })

  // Connector
  addPart('connector', (grp) => {
    grp.add(new THREE.Mesh(g.rearCap, m.stainless))
    const m12 = new THREE.Mesh(g.m12Nut, m.knurled)
    m12.position.y = -2.93
    grp.add(m12)
    grp.add(new THREE.Mesh(g.plug, m.plasticBlack))
    grp.add(new THREE.Mesh(g.cable, m.cableGrey))
  })

  // State
  let exploded = false
  let explodeFactor = 0
  let manualInteracted = false
  let selectedPartId: string | null = null
  let hoveredPartId: string | null = null
  let rotX = 0
  let rotY = 0
  let targetRotX = 0
  let targetRotY = 0
  let zoom = 1.18
  let targetZoom = 1.18
  const baseDistance = 9.4 * 1.25
  const restingRotation: [number, number, number] = [0.12, -0.95, 0]
  const targetLook = new THREE.Vector3(0, 0, 0)
  const currentLook = new THREE.Vector3(0, 0, 0)
  let night = document.documentElement.getAttribute('data-theme') === 'dark' ? 1 : 0
  let isDragging = false
  let isHovering = false
  let lastPointerX = 0
  let lastPointerY = 0
  let lastInputTime = -10
  let clockTime = 0
  let isVisible = true
  let isTabActive = true

  updateEnv(night)

  // Floating HTML Part Labels & Overlay Chrome
  const overlay = document.createElement('div')
  overlay.className = 'absolute inset-0 pointer-events-none overflow-hidden select-none'
  container.appendChild(overlay)

  // Top Left Concept Tag
  const conceptBox = document.createElement('div')
  conceptBox.className = 'absolute top-3 left-3 z-10 flex flex-col gap-2'
  conceptBox.innerHTML = `
    <button type="button" class="concept-tag pointer-events-auto cursor-pointer" aria-expanded="false">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
      ${V.tag}
    </button>
    <p class="concept-note hidden pointer-events-auto max-w-[19rem] rounded-sm border border-line bg-white/95 p-3 text-[0.8125rem] leading-snug text-ink-muted shadow-panel backdrop-blur">${V.note}</p>
  `
  overlay.appendChild(conceptBox)
  const conceptBtn = conceptBox.querySelector('button')!
  const conceptNote = conceptBox.querySelector('.concept-note')!
  conceptBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    const open = conceptNote.classList.toggle('hidden') === false
    conceptBtn.setAttribute('aria-expanded', String(open))
  })

  // Bottom Floating Toolbar
  const toolbar = document.createElement('div')
  toolbar.className = 'absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 sm:gap-2 pointer-events-auto'
  toolbar.setAttribute('role', 'toolbar')
  toolbar.setAttribute('aria-label', V.controls)
  toolbar.innerHTML = `
    <span class="viewer-tool !w-auto gap-2 px-3 text-[0.75rem] font-semibold uppercase tracking-[0.08em] max-sm:hidden" aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/></svg>
      ${V.drag}
    </span>
    <button type="button" class="viewer-tool" data-tool="zoom-in" aria-label="${V.zoomIn}">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
    </button>
    <button type="button" class="viewer-tool" data-tool="zoom-out" aria-label="${V.zoomOut}">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>
    </button>
    <button type="button" class="viewer-tool" data-tool="reset" aria-label="${V.reset}">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
    </button>
    <button type="button" class="viewer-tool" data-tool="explode" aria-pressed="false" aria-label="${V.explode}">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></svg>
    </button>
    <button type="button" class="viewer-tool" data-tool="full" aria-label="${V.full}">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
    </button>
  `
  overlay.appendChild(toolbar)

  const btnExplode = toolbar.querySelector('[data-tool="explode"]') as HTMLButtonElement
  toolbar.querySelector('[data-tool="zoom-in"]')?.addEventListener('click', (e) => {
    e.stopPropagation()
    manualInteracted = true
    targetZoom = Math.max(0.55, targetZoom * 0.82)
  })
  toolbar.querySelector('[data-tool="zoom-out"]')?.addEventListener('click', (e) => {
    e.stopPropagation()
    manualInteracted = true
    targetZoom = Math.min(1.8, targetZoom / 0.82)
  })
  toolbar.querySelector('[data-tool="reset"]')?.addEventListener('click', (e) => {
    e.stopPropagation()
    manualInteracted = true
    targetRotX = 0
    targetRotY = 0
    targetZoom = 1.18
    selectedPartId = null
    renderPartDetails()
  })
  btnExplode?.addEventListener('click', (e) => {
    e.stopPropagation()
    manualInteracted = true
    exploded = !exploded
    btnExplode.setAttribute('aria-pressed', String(exploded))
    btnExplode.setAttribute('aria-label', exploded ? V.reassemble : V.explode)
  })
  toolbar.querySelector('[data-tool="full"]')?.addEventListener('click', (e) => {
    e.stopPropagation()
    if (!document.fullscreenElement) container.requestFullscreen?.()
    else document.exitFullscreen?.()
  })

  // Part inspection card dialog
  const cardDialog = document.createElement('div')
  cardDialog.className = 'hidden pointer-events-auto absolute z-20 w-[min(22rem,calc(100%-1.5rem))] rounded-md border border-line bg-white/95 p-5 shadow-panel backdrop-blur-md bottom-16 left-1/2 -translate-x-1/2 sm:bottom-auto sm:top-14 sm:translate-x-0 sm:left-auto sm:right-3'
  cardDialog.setAttribute('role', 'dialog')
  overlay.appendChild(cardDialog)

  function renderPartDetails() {
    if (!selectedPartId) {
      cardDialog.classList.add('hidden')
      return
    }
    const idx = parts.findIndex((p) => p.id === selectedPartId)
    if (idx === -1) {
      cardDialog.classList.add('hidden')
      return
    }
    const part = parts[idx]
    cardDialog.classList.remove('hidden')
    cardDialog.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <p class="readout text-blue">Component ${String(idx + 1).padStart(2, '0')} / ${String(parts.length).padStart(2, '0')}</p>
        <button type="button" class="close-card -m-1 rounded p-1 text-ink-muted hover:text-navy cursor-pointer" aria-label="${V.closeDetails}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <h3 class="mt-2 font-display text-[1.6rem] font-semibold uppercase leading-none text-navy">${part.name}</h3>
      <p class="mt-3 text-small text-ink">${part.desc}</p>
      <p class="mt-3 text-[0.75rem] leading-snug text-ink-muted">${V.typical}</p>
      <div class="mt-4 flex items-center justify-between border-t border-line pt-3">
        <button type="button" class="btn-prev inline-flex items-center gap-1 text-small font-semibold text-blue cursor-pointer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg> Previous
        </button>
        <button type="button" class="btn-next inline-flex items-center gap-1 text-small font-semibold text-blue cursor-pointer">
          Next <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
        </button>
      </div>
    `
    cardDialog.querySelector('.close-card')?.addEventListener('click', (e) => {
      e.stopPropagation()
      selectedPartId = null
      renderPartDetails()
    })
    cardDialog.querySelector('.btn-prev')?.addEventListener('click', (e) => {
      e.stopPropagation()
      const prevIdx = (idx - 1 + parts.length) % parts.length
      selectedPartId = parts[prevIdx].id
      renderPartDetails()
    })
    cardDialog.querySelector('.btn-next')?.addEventListener('click', (e) => {
      e.stopPropagation()
      const nextIdx = (idx + 1) % parts.length
      selectedPartId = parts[nextIdx].id
      renderPartDetails()
    })
  }

  // Floating part pill labels
  const labelElements: { id: string; el: HTMLButtonElement; anchor: THREE.Vector3 }[] = parts.map((p, i) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'part-label pointer-events-auto absolute z-10 transition-opacity duration-300'
    btn.setAttribute('aria-pressed', 'false')
    btn.innerHTML = `<b>${i + 1}</b> ${p.name}`
    overlay.appendChild(btn)
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      manualInteracted = true
      selectedPartId = selectedPartId === p.id ? null : p.id
      renderPartDetails()
    })
    return { id: p.id, el: btn, anchor: new THREE.Vector3(...p.anchor) }
  })

  // Raycasting for part clicks
  const raycaster = new THREE.Raycaster()
  const mouseVec = new THREE.Vector2()

  container.addEventListener('pointerdown', (e) => {
    manualInteracted = true
    isDragging = true
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    lastInputTime = performance.now() / 1000
    container.setAttribute('data-grabbing', 'true')
  })

  window.addEventListener('pointermove', (e) => {
    if (!isDragging) {
      const rect = container.getBoundingClientRect()
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        isHovering = true
        mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(mouseVec, camera)
        const hits = raycaster.intersectObjects(innerGroup.children, true)
        let foundId: string | null = null
        for (const hit of hits) {
          let o: THREE.Object3D | null = hit.object
          while (o && o !== innerGroup) {
            if (o.userData.partId) {
              foundId = o.userData.partId
              break
            }
            o = o.parent
          }
          if (foundId) break
        }
        hoveredPartId = foundId
      } else {
        isHovering = false
        hoveredPartId = null
      }
      return
    }

    const dx = e.clientX - lastPointerX
    const dy = e.clientY - lastPointerY
    lastPointerX = e.clientX
    lastPointerY = e.clientY
    lastInputTime = performance.now() / 1000

    targetRotY += dx * 0.007
    targetRotX = THREE.MathUtils.clamp(targetRotX + dy * 0.006, -0.65, 0.65)
  })

  window.addEventListener('pointerup', () => {
    if (isDragging) {
      isDragging = false
      container.removeAttribute('data-grabbing')
    }
  })

  container.addEventListener('wheel', (e) => {
    e.preventDefault()
    manualInteracted = true
    targetZoom = THREE.MathUtils.clamp(targetZoom + (e.deltaY > 0 ? 0.08 : -0.08), 0.55, 1.8)
  }, { passive: false })

  container.addEventListener('click', (e) => {
    const rect = container.getBoundingClientRect()
    mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(mouseVec, camera)
    const hits = raycaster.intersectObjects(innerGroup.children, true)
    let foundId: string | null = null
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object
      while (o && o !== innerGroup) {
        if (o.userData.partId) {
          foundId = o.userData.partId
          break
        }
        o = o.parent
      }
      if (foundId) break
    }
    if (foundId) {
      manualInteracted = true
      selectedPartId = selectedPartId === foundId ? null : foundId
      renderPartDetails()
    }
  })

  // Auto-demonstration exploded view loop (every 3.8s until visitor takes over)
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!reducedMotion) {
    const demoInterval = setInterval(() => {
      if (manualInteracted) {
        clearInterval(demoInterval)
        return
      }
      exploded = !exploded
      btnExplode?.setAttribute('aria-pressed', String(exploded))
    }, 3800)
  }

  // Theme observer
  const observer = new MutationObserver(() => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
    night = isDark ? 1 : 0
    gridShaderMat.uniforms.uNight.value = night
    updateEnv(night)
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  // Visibility & Intersection
  const io = new IntersectionObserver((entries) => {
    isVisible = entries[0].isIntersecting
  }, { threshold: 0.05 })
  io.observe(container)

  document.addEventListener('visibilitychange', () => {
    isTabActive = document.visibilityState === 'visible'
  })

  // Resize handler
  function handleResize() {
    const w = container.clientWidth
    const h = container.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  }
  window.addEventListener('resize', handleResize)

  // Animation Loop
  let lastTime = performance.now()
  let hasFadedPoster = false
  const tmpVec = new THREE.Vector3()
  const partPosTemp = new THREE.Vector3()

  function tick() {
    requestAnimationFrame(tick)
    if (!isVisible || !isTabActive) return

    const now = performance.now()
    const dt = Math.min((now - lastTime) / 1000, 1 / 20)
    lastTime = now
    clockTime += dt

    const entrance = reducedMotion ? 1 : easeOut(Math.min(clockTime / 1.6, 1))

    // Explode factor
    explodeFactor = damp(explodeFactor, exploded ? 1 : 0, reducedMotion ? 50 : 2.6, dt)

    // Turntable rotation
    const idleSeconds = now / 1000 - lastInputTime
    const rotSpeed = !manualInteracted ? 0.22 : isDragging || selectedPartId ? 0 : isHovering ? 0.05 : idleSeconds < 1.5 ? 0.08 : 0.22
    targetRotY += rotSpeed * dt
    rotY = damp(rotY, targetRotY, 6, dt)
    rotX = damp(rotX, targetRotX, 6, dt)

    // Pivot group transform
    const entranceTurn = (1 - entrance) * -1.3
    pivotGroup.rotation.set(restingRotation[0] + rotX, restingRotation[1] + rotY + entranceTurn, restingRotation[2])
    const scale = 0.82 + entrance * 0.18
    pivotGroup.scale.setScalar(scale)
    pivotGroup.position.y = (1 - entrance) * -0.6 + (reducedMotion ? 0 : Math.sin(clockTime * 0.8) * 0.04)

    // Zoom and camera
    zoom = damp(zoom, targetZoom, 5, dt)
    const baseD = baseDistance * (exploded ? 1.32 : 1) * (selectedPartId ? 0.75 : 1)
    const curDist = baseD * zoom * (1 + (1 - entrance) * 0.25)

    // Floating drift
    const drift = !reducedMotion ? Math.sin(clockTime * 0.18) * 0.22 : 0
    const az = drift
    const pol = Math.PI / 2 - 0.16 + (!reducedMotion ? Math.sin(clockTime * 0.13) * 0.05 : 0)

    // Focus target
    if (selectedPartId) {
      const sp = parts.find((p) => p.id === selectedPartId)
      if (sp) {
        sp.group.getWorldPosition(tmpVec)
        targetLook.lerp(tmpVec, 1 - Math.exp(-4 * dt))
      }
    } else {
      const expOffset = exploded ? -0.35 : 0
      targetLook.set(0, THREE.MathUtils.lerp(targetLook.y, expOffset, 1 - Math.exp(-3 * dt)), 0)
    }
    currentLook.lerp(targetLook, 1 - Math.exp(-4 * dt))

    camera.position.set(
      currentLook.x + curDist * Math.sin(pol) * Math.sin(az),
      currentLook.y + curDist * Math.cos(pol),
      currentLook.z + curDist * Math.sin(pol) * Math.cos(az)
    )
    camera.lookAt(currentLook)

    // Update parts explode position and highlight
    for (const p of parts) {
      const raw = THREE.MathUtils.clamp((explodeFactor - p.delay) / (1 - p.delay || 1), 0, 1)
      const e = smooth(raw)
      p.group.position.set(p.offset[0] * e, p.offset[1] * e, p.offset[2] * e)

      const isSel = selectedPartId === p.id
      const isHov = hoveredPartId === p.id
      const targetGlow = isSel ? 1 : isHov ? 0.45 : 0
      const targetFade = selectedPartId && !isSel ? 0.28 : 1

      for (let i = 0; i < p.materials.length; i++) {
        const mat = p.materials[i]
        if (mat.emissive) {
          mat.emissive.copy(p.origEmissive[i]).lerp(HIGHLIGHT, targetGlow * 0.85)
          mat.emissiveIntensity = p.origEmissiveInt[i] + targetGlow * 0.55
        }
        mat.opacity = p.origOpacity[i] * targetFade
      }
    }

    // Update 3D part labels position
    const showLabels = explodeFactor > 0.35 || !!selectedPartId
    const containerW = container.clientWidth
    const containerH = container.clientHeight

    for (const lbl of labelElements) {
      if (!showLabels) {
        lbl.el.style.opacity = '0'
        lbl.el.style.pointerEvents = 'none'
        continue
      }
      const p = parts.find((x) => x.id === lbl.id)!
      lbl.anchor.clone().applyMatrix4(p.group.matrixWorld)
      partPosTemp.copy(lbl.anchor).applyMatrix4(p.group.matrixWorld).project(camera)

      if (partPosTemp.z > 1) {
        lbl.el.style.opacity = '0'
        lbl.el.style.pointerEvents = 'none'
        continue
      }

      const x = (partPosTemp.x * 0.5 + 0.5) * containerW
      const y = (-partPosTemp.y * 0.5 + 0.5) * containerH

      lbl.el.style.transform = `translate3d(${x}px, ${y}px, 0)`
      lbl.el.style.opacity = '1'
      lbl.el.style.pointerEvents = 'auto'
      lbl.el.setAttribute('aria-pressed', String(selectedPartId === lbl.id))
    }

    // Grid shader time
    gridShaderMat.uniforms.uTime.value = clockTime

    renderer.render(scene, camera)

    // Smoothly fade out the fallback poster image once WebGL is running
    if (!hasFadedPoster && clockTime > 0.08) {
      hasFadedPoster = true
      if (poster) {
        poster.style.opacity = '0'
        poster.style.pointerEvents = 'none'
      }
    }
  }

  tick()
}

// Auto initialize on DOMContentLoaded or immediate
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeroViewer)
} else {
  initHeroViewer()
}
