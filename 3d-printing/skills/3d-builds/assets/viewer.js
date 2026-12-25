import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { solidcraftControls } from '../../browser-3d-sketch/solidcraft-controls.js'

const { doc, geometry } = payload
const $ = (id) => document.getElementById(id)
const V = (a) => new T.Vector3(...a),
  round = (n) => +n.toFixed(2),
  mm = (p) => p.toArray().map(round)
const add = (el, tag, text) => {
  const a = document.createElement(tag)
  a.textContent = text
  el.append(a)
  return a
}
const select = (ids, id) =>
  ids.forEach((k) => {
    $(k).classList.toggle('on', id === k)
    $(k).setAttribute('aria-pressed', id === k)
  })
document.title = doc.title + ' · SIMBA 3D'
document.querySelector('h1').textContent = doc.title
doc.versions.forEach((v, i) => (add($('version'), 'option', v.label).value = i))
$('version').disabled = doc.versions.length === 1
const canvas = document.querySelector('canvas'),
  scene = new T.Scene()
$('error').textContent = 'Для просмотра включите WebGL 2.'
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true })
renderer.localClippingEnabled = true
renderer.setPixelRatio(Math.min(2, devicePixelRatio))
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 1e5)
const controls = new OrbitControls(camera, canvas)
controls.minZoom = 0.12
controls.maxZoom = 100

scene.add(new T.HemisphereLight(0xfffaff, 0xb7af98, 1.48))
for (const [x, y, z, k] of [
  [4, 7, 3, 2],
  [-5, 1, 3, 0.8],
  [0, 2, -4, 1.6],
]) {
  const sun = new T.DirectionalLight(0xfff7e9, k)
  sun.position.set(x, y, z)
  scene.add(sun)
}
const views = { iso: [0.65, 0.55, 1], front: [0, 0, 1], top: [0, 1, 0.0001], side: [1, 0, 0] }
const cache = new Map(),
  ray = new T.Raycaster(),
  plane = new T.Plane()
let version,
  parts = [],
  view = 'iso',
  tool,
  selected,
  points = [],
  line,
  tab,
  box
const label = (p) => p.userData.name
function render() {
  renderer.render(scene, camera)
  const bounds = canvas.getBoundingClientRect()
  for (const [i, p] of points.entries()) {
    const n = p.point.clone().project(camera),
      dot = $('dots').children[i]
    dot.style.left = ((n.x + 1) * bounds.width) / 2 + 'px'
    dot.style.top = ((1 - n.y) * bounds.height) / 2 + 'px'
  }
}
function fit(key) {
  view = key
  select(Object.keys(views), view)
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  if (!width || !height) return
  renderer.setSize(width, height, false)
  const b = new T.Box3()
  for (const m of parts) b.expandByObject(m, true)
  const center = b.getCenter(new T.Vector3()),
    d = b.getSize(new T.Vector3()).length()
  camera.position.copy(center).addScaledVector(V(views[key]).normalize(), d * 3)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const projected = new T.Box3(),
    vertex = new T.Vector3()
  for (const m of parts) {
    const t = camera.matrixWorldInverse.clone().multiply(m.matrixWorld)
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i++)
      projected.expandByPoint(vertex.fromBufferAttribute(pos, i).applyMatrix4(t))
  }
  const offset = projected.getCenter(new T.Vector3())
  offset.z = 0
  offset.applyQuaternion(camera.quaternion)
  center.add(offset)
  camera.position.add(offset)
  const span = projected.getSize(new T.Vector3())
  const half = Math.max((span.y * height) / Math.max(48, height - 116), (span.x * height) / width) * 0.57
  const side = (half * width) / height
  Object.assign(camera, {
    top: half,
    bottom: -half,
    left: -side,
    right: side,
    zoom: 1,
    far: d * 10,
    near: d * 0.001,
  })
  camera.updateProjectionMatrix()
  controls.target.copy(center)
  controls.update()
  render()
}
// Render the winding count of the clipped surface, then shade only its interior.
const stencil = new T.Group()
scene.add(stencil)
function resetSection() {
  for (const p of stencil.children) {
    if (p.userData.cap) p.geometry.dispose()
    p.material.dispose()
  }
  stencil.clear()
  parts.forEach((p, i) => {
    const masks = [T.BackSide, T.FrontSide].map((side, j) => {
      const op = j ? T.DecrementWrapStencilOp : T.IncrementWrapStencilOp
      const mask = new T.Mesh(
        p.geometry,
        new T.MeshBasicMaterial({
          side,
          colorWrite: false,
          depthWrite: false,
          depthTest: false,
          clippingPlanes: [plane],
          stencilWrite: true,
          stencilFunc: T.AlwaysStencilFunc,
          stencilFail: op,
          stencilZFail: op,
          stencilZPass: op,
        }),
      )
      mask.renderOrder = i * 3 + 1
      stencil.add(mask)
      return mask
    })
    const cap = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: new T.Color(p.userData.color).lerp(new T.Color('#ff9a54'), 0.48),
        side: T.DoubleSide,
        stencilWrite: true,
        stencilRef: 0,
        stencilFunc: T.NotEqualStencilFunc,
      }),
    )
    cap.userData.cap = true
    cap.renderOrder = i * 3 + 3
    cap.onAfterRender = (r) => r.clearStencil()
    stencil.add(cap)
    p.renderOrder = parts.length * 3 + 1
    cap.userData.update = () => {
      for (const mask of masks) {
        mask.position.copy(p.position)
        mask.quaternion.copy(p.quaternion)
      }
      plane.projectPoint(box.getCenter(new T.Vector3()), cap.position)
      cap.lookAt(cap.position.clone().add(plane.normal))
      cap.scale.setScalar(box.getSize(new T.Vector3()).length() * 2)
    }
  })
}
function cut() {
  const axis = $('cut').value
  $('plane').hidden = !axis
  if (axis) {
    const i = 'XYZ'.indexOf(axis)
    plane.normal.set(0, 0, 0).setComponent(i, -1)
    plane.constant = T.MathUtils.lerp(
      box.min.getComponent(i),
      box.max.getComponent(i),
      $('plane').value / 100,
    )
  }
  stencil.visible = !!axis
  if (axis) for (const child of stencil.children) child.userData.update?.()
  for (const m of parts) m.material.clippingPlanes = axis ? [plane] : []
  render()
}
function pose() {
  const s = $('explode').value / 100,
    t = $('travel').value / 100,
    m = version.motion
  $('amount').textContent = Math.round(100 * s) + ' %'
  if (m)
    $('travelValue').textContent = [
      Math.hypot(...m.delta) ? round(t * Math.hypot(...m.delta)) + ' мм' : '',
      m.degrees ? round(m.degrees * t) + '°' : '',
    ]
      .filter(Boolean)
      .join(' · ')
  box = new T.Box3()
  for (const p of parts) {
    const a = p.userData
    p.rotation.set(...a.rotate.map(T.MathUtils.degToRad))
    p.position.copy(V(a.at)).addScaledVector(V(a.explode), s)
    if (m?.part === a.id) {
      const q = new T.Quaternion().setFromAxisAngle(
        V(m.axis).normalize(),
        T.MathUtils.degToRad(m.degrees * t),
      )
      p.position.sub(V(m.pivot)).applyQuaternion(q).add(V(m.pivot)).addScaledVector(V(m.delta), t)
      p.quaternion.premultiply(q)
    }
    p.updateMatrixWorld()
    box.expandByObject(p, true)
  }
  cut()
}
function clear() {
  points = []
  $('dots').replaceChildren()
  if (line) {
    scene.remove(line)
    line.geometry.dispose()
    line.material.dispose()
    line = null
  }
  $('edit').hidden = true
  $('request').hidden = true
}
function highlight(m) {
  selected = m
  for (const [i, p] of parts.entries()) {
    p.material.emissive.setHex(p === m ? 0x34240c : 0)
    const b = $('parts').children[i]
    b.classList.toggle('on', p === m)
    b.setAttribute('aria-pressed', p === m)
  }
  render()
}
function choose(next) {
  tool = next
  select(['pick', 'measure', 'pin'], tool)
  clear()
  highlight(null)
  $('readout').textContent = {
    pick: 'Выберите деталь на модели',
    measure: 'Укажите две точки на поверхности',
    pin: 'Укажите место правки',
  }[tool]
}
function focusPart(m) {
  highlight(m)
  const size = mm(new T.Box3().setFromObject(m, true).getSize(new T.Vector3()))
  $('readout').textContent = label(m) + ' · ' + size.join(' × ') + ' мм'
}
function pick(x, y) {
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - (2 * (y - r.top)) / r.height),
    camera,
  )
  const hit = ray
    .intersectObjects(parts, false)
    .find((h) => !$('cut').value || plane.distanceToPoint(h.point) >= 0)
  if (!hit) return
  if (tool === 'pick') {
    focusPart(hit.object)
    return
  }
  if (points.length === 2 || tool === 'pin') clear()
  points.push(hit)
  add($('dots'), 'span', '')
  highlight(hit.object)
  const local = mm(hit.object.worldToLocal(hit.point.clone()))
  if (tool === 'pin') {
    $('readout').textContent = label(hit.object) + ' · правка'
    $('edit').hidden = false
    $('change').oninput()
    $('anchor').textContent = label(hit.object) + ' · XYZ детали ' + local.join(', ') + ' мм'
    $('edit').scrollIntoView({ block: 'nearest' })
    $('change').focus({ preventScroll: true })
  } else if (points.length === 2) {
    line = new T.Line(
      new T.BufferGeometry().setFromPoints(points.map((p) => p.point)),
      new T.LineBasicMaterial({ color: 0xb74427, depthTest: false }),
    )
    line.renderOrder = 10
    scene.add(line)
    $('readout').textContent =
      '≈ ' + round(hit.point.distanceTo(points[0].point)) + ' мм · между точками в этом виде'
  } else $('readout').textContent = 'Первая точка · ' + label(hit.object) + ' · выберите вторую'
  render()
}
function feedback() {
  const hit = points[0],
    p = hit.object.userData
  return JSON.stringify({
    artifact: doc.id,
    version: version.label,
    part: p.id,
    sha256: doc.assets[p.file].sha256,
    localMM: mm(hit.object.worldToLocal(hit.point.clone())),
    travelPercent: +$('travel').value,
    explodePercent: +$('explode').value,
    change: $('change').value.trim(),
  })
}
$('copy').onclick = async () => {
  const text = feedback()
  $('request').value = text
  $('request').hidden = false
  try {
    await navigator.clipboard.writeText(text)
    $('copy').textContent = 'Скопировано'
  } catch {
    $('request').select()
    $('copy').textContent = 'Скопируйте текст ниже'
  }
  $('request').scrollIntoView({ block: 'nearest' })
}
$('change').oninput = () => {
  $('request').hidden = true
  $('copy').textContent = 'Скопировать запрос'
}
let down
canvas.addEventListener(
  'pointerdown',
  (e) => {
    down = e.button === 0 && e.isPrimary ? [e.clientX, e.clientY] : null
  },
  true,
)
solidcraftControls(controls, () => fit(view))
canvas.addEventListener('click', (e) => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) pick(e.clientX, e.clientY)
  down = null
})
function pane(key) {
  tab = key
  const tabs = ['design', 'test', 'make']
  select(tabs, key)
  tabs.forEach((k) => ($(k + 'Pane').hidden = k !== key))
  document.querySelector('article').scrollTop = 0
}
function load() {
  clear()
  for (const p of parts) {
    scene.remove(p)
    p.material.dispose()
  }
  version = doc.versions[+$('version').value]
  $('summary').textContent = version.summary
  $('overall').textContent = ''
  for (const id of ['parts', 'checks', 'steps', 'links', 'bom']) $(id).replaceChildren()
  parts = version.parts.map((a) => {
    if (!cache.has(a.file)) {
      const bytes = Uint8Array.from(atob(geometry[a.file]), (c) => c.charCodeAt(0))
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(bytes.buffer), 3))
      g.computeVertexNormals()
      g.computeBoundingBox()
      cache.set(a.file, g)
    }
    const p = new T.Mesh(
      cache.get(a.file),
      new T.MeshStandardMaterial({ color: a.color, roughness: 0.72, side: T.DoubleSide }),
    )
    scene.add(p)
    p.userData = a
    const btn = add($('parts'), 'button', '')
    btn.className = 'part'
    add(btn, 'i', '').style.background = a.color
    const info = add(btn, 'span', a.name)
    add(info, 'small', mm(p.geometry.boundingBox.getSize(new T.Vector3())).join(' × '))
    if (a.note) add(info, 'small', a.note)
    btn.onclick = () => {
      choose('pick')
      focusPart(p)
    }
    add($('bom'), 'p', '1 × ' + a.name)
    return p
  })
  resetSection()
  if (version.fit?.solids > 1)
    add(
      $('checks'),
      'li',
      'Проверка STL · положений: ' +
        version.fit.samples +
        '. Пересечений больше 0,001 мм³ в них нет. Между ними возможны касания.',
    )
  for (const id of ['steps', 'checks']) for (const s of version[id]) add($(id), 'li', s)
  function link(name, url) {
    add($('links'), 'a', name + ' ↗').href = url
  }
  if (version.cad) link('SolidCraft', version.cad)
  for (const p of version.plates)
    link(
      ['PancakeSlicer · ' + p.name, p.minutes && p.minutes + ' мин', p.grams && p.grams + ' г']
        .filter(Boolean)
        .join(' · '),
      p.url,
    )
  for (const name of version.files) {
    const b = add($('links'), 'button', 'Адрес файла · ' + name)
    b.onclick = async () => {
      const u = new URL(name, location.href).href
      const area = add($('links'), 'textarea', u)
      area.readOnly = true
      area.select()
      try {
        await navigator.clipboard.writeText(u)
        b.textContent = 'Скопировано · ' + name
      } catch {}
    }
  }
  if (version.files.length)
    add($('links'), 'small', 'Откройте скопированный адрес в новой вкладке для скачивания.')
  $('drive').hidden = !version.motion
  if (version.motion) document.querySelector('[for=travel]').textContent = version.motion.label
  $('explode').hidden = $('amount').parentElement.hidden = !version.parts.some((p) =>
    Math.hypot(...p.explode),
  )
  $('explode').value = $('travel').value = 0
  $('cut').value = ''
  $('plane').value = 50
  $('change').value = ''
  $('change').oninput()
  pane(tab || 'design')
  choose('pick')
  pose()
  fit('iso')
  $('overall').textContent = 'В сборе · ' + mm(box.getSize(new T.Vector3())).join(' × ') + ' мм'
}
for (const k of Object.keys(views)) $(k).onclick = () => fit(k)
for (const k of ['pick', 'measure', 'pin']) $(k).onclick = () => choose(k)
for (const k of ['design', 'test', 'make']) $(k).onclick = () => pane(k)
for (const k of ['explode', 'travel'])
  $(k).oninput = () => {
    $(k === 'explode' ? 'travel' : 'explode').value = 0
    choose('pick')
    pose()
    fit(view)
  }
$('reset').onclick = () => fit(view)
$('plane').oninput = $('cut').onchange = () => {
  choose('pick')
  cut()
}
$('version').onchange = load
controls.addEventListener('change', render)
new ResizeObserver(() => fit(view)).observe(canvas)
load()
$('error').hidden = true
// Read-only inspection for browser checks and other agents.
window.buildState = () => ({
  id: doc.id,
  version: version.label,
  view,
  tab,
  tool,
  zoom: camera.zoom,
  selected: selected?.userData.id,
  points: points.length,
  bounds: [mm(box.min), mm(box.max)],
  camera: mm(camera.position),
  target: mm(controls.target),
  parts: parts.map((p) => ({
    id: p.userData.id,
    at: mm(p.position),
    matrix: p.matrixWorld.toArray(),
    triangles: p.geometry.attributes.position.count / 3,
  })),
})
document.body.dataset.ready = 'true'
