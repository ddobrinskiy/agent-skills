import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { solidcraftControls } from '../../browser-3d-sketch/solidcraft-controls.js'

import { geometryOf, comparison, contact, dispose, plate } from './inspect.js'
import { mesh } from './recipe.cjs'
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
  const visible = mode ? overlay : parts
  const b = new T.Box3()
  if (arrow) b.expandByObject(arrow, true)
  for (const m of visible) b.expandByObject(m, true)
  const center = b.getCenter(new T.Vector3()),
    d = b.getSize(new T.Vector3()).length()
  camera.position.copy(center).addScaledVector(V(views[key]).normalize(), d * 3)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const projected = new T.Box3(),
    vertex = new T.Vector3()
  for (const m of arrow ? [...visible, arrow.line, arrow.cone] : visible) {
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
function transform(p, s, t) {
  const m = version.motion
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
    transform(p, s, t)
    box.expandByObject(p, true)
  }
  cut()
}
function clear() {
  sendToken++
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
    pick: tab === 'test' && version.motion ? 'Тяните деталь вдоль оси' : 'Выберите деталь на модели',
    measure: 'Укажите две точки на поверхности',
    pin: 'Укажите место правки',
  }[tool]
}
function focusPart(m) {
  highlight(m)
  const size = mm(new T.Box3().setFromObject(m, true).getSize(new T.Vector3()))
  $('readout').textContent = label(m) + ' · ' + size.join(' × ') + ' мм'
}
function surface(x, y) {
  const r = canvas.getBoundingClientRect()
  ray.setFromCamera(
    new T.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - (2 * (y - r.top)) / r.height),
    camera,
  )
  const hit = ray
    .intersectObjects(parts, false)
    .find((h) => !$('cut').value || plane.distanceToPoint(h.point) >= 0)
  return hit
}
function pick(x, y) {
  if (mode) return
  const hit = surface(x, y)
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
    $('change').value = ''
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
    publication: location.pathname.replace(/index[.]html$/, ''),
    dimensions,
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
  sendToken++
  $('send').hidden = location.origin !== 'https://files.sso.gnez.do'
  $('send').disabled = !$('change').value.trim()
  $('receipt').textContent = $('send').hidden
    ? 'Скопируйте запрос в чат.'
    : 'Отправить точку, размеры и комментарий в папку «00 Inbox».'

  $('request').hidden = true
  $('copy').textContent = 'Скопировать запрос'
}
let dimensions = {},
  overlay = [],
  mode = '',
  drag,
  position = 0,
  sendToken = 0,
  arrow,
  dirty = false
function closeOverlay() {
  if (!mode) return
  dispose(overlay, scene)
  overlay = []
  mode = ''
  parts.forEach((p) => (p.visible = true))
  for (const id of ['delta', 'bed']) $(id).hidden = true
  for (const id of ['basic', 'dimensions']) $(id).hidden = false
  document.querySelector('.tools').hidden = false
  $('compare').classList.remove('on')
  for (const b of $('plates').children) b.classList.remove('on')
  choose('pick')
  pose()
  fit('iso')
}
function inspect(key, objects, button) {
  overlay = objects
  mode = key
  parts.forEach((p) => (p.visible = false))
  scene.add(...objects)
  document.querySelector('.tools').hidden = $('basic').hidden = $('dimensions').hidden = true
  button.classList.add('on')
  $('readout').textContent =
    key === 'compare' ? 'Изменения относительно ' + version.compareTo : 'PancakeSlicer · 250 × 210 мм'
  fit(key === 'compare' ? 'iso' : 'top')
}
function resetPose() {
  $('cut').value = ''
  $('travel').value = $('explode').value = position = 0
  $('collision').textContent = ''
  choose('pick')
  pose()
}
$('compare').onclick = () => {
  if (mode) return closeOverlay()
  resetPose()
  const data = payload.diffs[$('version').value]
  inspect('compare', comparison(parts, data), $('compare'))
  $('delta').hidden = false
  $('diff').replaceChildren()
  add($('diff'), 'span', '+ Добавлено · ' + round(data.added.mm3) + ' мм³')
  add($('diff'), 'span', '− Убрано · ' + round(data.removed.mm3) + ' мм³')
  $('opacity').value = 82
  $('opacity').oninput = () => {
    for (const p of overlay.slice(parts.length)) p.material.opacity = $('opacity').value / 100
    render()
  }
}
function showPlate(p, b) {
  const previous = mode
  closeOverlay()
  if (previous === p.gcode) return
  resetPose()
  const job = payload.beds[p.gcode],
    bed = plate(job)
  inspect(p.gcode, bed.objects, b)
  $('bed').hidden = false
  $('metrics').textContent = [p.material, p.minutes + ' мин', p.grams + ' г'].join(' · ')
  $('layer').max = p.layers
  $('layer').value = p.layers
  $('supports').disabled = !p.supports
  $('supports').checked = !!p.supports
  $('supportLabel').textContent = p.supports ? 'Опоры · оранжевые' : 'В слайсе нет линий опор'
  $('layer').oninput = $('supports').onchange = () => {
    const i = +$('layer').value - 1
    bed.show(i, $('supports').checked)
    $('height').textContent = i + 1 + ' / ' + p.layers + ' · ' + job.layers[i].z + ' мм'
    render()
  }
  $('layer').oninput()
}
function force() {
  const l = version.load
  if (arrow) {
    scene.remove(arrow)
    arrow.dispose()
    arrow = null
  }
  if (l && tab === 'test' && !dirty) {
    const f = +$('force').value
    const dir = V(l.direction).normalize(),
      length = 12 + f * 0.42
    arrow = new T.ArrowHelper(dir, V(l.point).addScaledVector(dir, -length), length, 0xe04418, 6, 4)
    arrow.visible = f > 0
    scene.add(arrow)
    $('forceValue').textContent = f + ' Н'
    $('moment').textContent = 'Плечо ' + l.armMM + ' мм · момент ' + round((f * l.armMM) / 1000) + ' Н·м'
  }
  render()
}
$('force').oninput = () => {
  force()
  fit(view)
}
function refresh() {
  const next = []
  try {
    for (const p of parts) {
      const ops = p.userData.recipe
      const changed = version.parameters.some((q) => dimensions[q.id] !== q.value)
      next.push(ops && changed ? geometryOf(mesh(ops, dimensions)) : cache.get(p.userData.file))
    }
  } catch {
    next.forEach((g, i) => {
      if (g !== cache.get(parts[i].userData.file)) g.dispose()
    })
    return false
  }
  dirty = version.parameters.some((q) => dimensions[q.id] !== q.value)
  parts.forEach((p, i) => {
    if (p.geometry !== cache.get(p.userData.file)) p.geometry.dispose()
    p.geometry = next[i]
    $('parts').children[i].querySelector('small').textContent = mm(
      p.geometry.boundingBox.getSize(new T.Vector3()),
    ).join(' × ')
  })
  $('preview').hidden = !dirty
  for (const el of document.querySelectorAll('#steps,#checks')) el.previousElementSibling.hidden = dirty
  $('status').textContent =
    'Эскиз · исходные проверки и слайс относятся к сохранённой версии. Отправьте правку через точку на модели.'
  for (const id of ['plates', 'compare', 'links', 'checks', 'summary', 'steps', 'forces'])
    $(id).hidden = dirty
  $('forces').hidden = dirty || !version.load
  $('compare').hidden = dirty || !version.compareTo
  $('cut').value = ''
  $('explode').value = 0
  choose('pick')
  resetSection()
  pose()
  $('overall').textContent =
    (dirty ? 'Эскиз · ' : 'В сборе · ') + mm(box.getSize(new T.Vector3())).join(' × ') + ' мм'
  if (version.motion) {
    const hit = contact(mover(), parts)
    $('collision').textContent = hit ? 'Контакт · ' + hit + '. Отведите деталь.' : ''
  }
  fit(view)
  return true
}
function parameterUI() {
  dimensions = Object.fromEntries(version.parameters.map((p) => [p.id, p.value]))
  $('dimensions').replaceChildren()
  for (const p of version.parameters) {
    const row = add($('dimensions'), 'div', '')
    row.className = 'row'
    const l = add(row, 'label', p.label),
      out = add(row, 'output', p.value + ' мм')
    const input = add($('dimensions'), 'input', '')
    l.htmlFor = input.id = 'param-' + p.id
    Object.assign(input, { type: 'range', min: p.min, max: p.max, step: p.step, value: p.value })
    input.oninput = () => {
      const before = dimensions[p.id]
      dimensions[p.id] = +input.value
      if (!refresh()) {
        input.value = dimensions[p.id] = before
        $('readout').textContent = 'Размер недоступен'
      }
      out.textContent = input.value + ' мм'
    }
  }
}
$('restore').onclick = () => {
  parameterUI()
  resetPose()
  refresh()
}
const mover = () => parts.find((p) => p.userData.id === version.motion.part)
function travel(goal, refit) {
  const p = mover()
  $('explode').value = 0
  choose('pick')
  const sign = Math.sign(goal - position)
  $('collision').textContent = ''
  // A diameter change can put the solid inside an obstacle. Permit withdrawal.
  let blocked = !!contact(p, parts)
  for (let t = position + sign; sign && (goal - t) * sign >= 0; t += sign) {
    transform(p, 0, t / 100)
    const hit = contact(p, parts)
    if (hit && !blocked && (t !== 0 || dirty)) {
      $('collision').textContent = 'Контакт · ' + hit + ' · ход остановлен'
      break
    }
    blocked = !!hit
    position = t
  }
  if (blocked) $('collision').textContent = 'Есть контакт поверхностей'
  $('travel').value = position
  pose()
  if (refit) fit(view)
}
canvas.addEventListener(
  'pointerdown',
  (e) => {
    if (
      !version.motion ||
      mode ||
      tab !== 'test' ||
      tool !== 'pick' ||
      e.button !== 0 ||
      !e.isPrimary ||
      +$('explode').value
    )
      return
    const hit = surface(e.clientX, e.clientY)
    if (hit?.object !== mover()) return
    const axis = V(version.motion.delta)
    const v = axis.clone().project(camera).sub(new T.Vector3().project(camera))
    const dx = (v.x * canvas.clientWidth) / 2,
      dy = (-v.y * canvas.clientHeight) / 2
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: position, dx, dy }
    canvas.setPointerCapture(e.pointerId)
    e.stopImmediatePropagation()
  },
  true,
)
canvas.addEventListener(
  'pointermove',
  (e) => {
    if (drag?.id !== e.pointerId) return
    const { x, y, t, dx, dy } = drag
    const distance = dx * dx + dy * dy
    const change =
      distance < 100 ? (e.clientX - x) / 150 : ((e.clientX - x) * dx + (e.clientY - y) * dy) / distance
    travel(Math.max(0, Math.min(100, Math.round(t + 100 * change))), false)
    e.stopImmediatePropagation()
  },
  true,
)
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(
    event,
    (e) => {
      if (drag?.id === e.pointerId) {
        drag = null
        fit(view)
        e.stopImmediatePropagation()
      }
    },
    true,
  )
$('send').onclick = async () => {
  if (!points.length || !$('change').value.trim()) return
  const token = ++sendToken
  $('send').disabled = true
  $('receipt').textContent = 'Отправляем…'
  try {
    const result = await fetch('/api/3d-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: feedback(),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    if (!result.ok) throw Error()
    const { receipt } = await result.json()
    if (!/^[0-9a-f]{24}$/.test(receipt)) throw Error()
    if (token === sendToken) $('receipt').textContent = 'Входящие SIMBA · ' + receipt.slice(0, 8)
  } catch {
    if (token === sendToken) {
      $('send').disabled = false
      $('receipt').textContent = 'Нет подтверждения. Повторите или скопируйте запрос.'
    }
  }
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
  closeOverlay()
  tab = key
  if (tool === 'pick' && !selected)
    $('readout').textContent =
      tab === 'test' && version.motion ? 'Тяните деталь вдоль оси' : 'Выберите деталь на модели'
  force()
  if (version.load) fit(view)
  const tabs = ['design', 'test', 'make']
  select(tabs, key)
  tabs.forEach((k) => ($(k + 'Pane').hidden = k !== key))
  document.querySelector('article').scrollTop = 0
}
function load() {
  closeOverlay()
  drag = null
  position = 0
  dirty = false
  $('preview').hidden = true
  for (const el of document.querySelectorAll('#steps,#checks')) el.previousElementSibling.hidden = false
  $('collision').textContent = ''
  for (const id of ['links', 'steps', 'checks', 'summary', 'plates']) $(id).hidden = false
  for (const p of parts) if (p.geometry !== cache.get(p.userData.file)) p.geometry.dispose()
  clear()
  for (const p of parts) {
    scene.remove(p)
    p.material.dispose()
  }
  version = doc.versions[+$('version').value]
  parameterUI()
  $('plates').replaceChildren()
  for (const p of version.plates)
    if (p.gcode) {
      const b = add($('plates'), 'button', 'Стол · ' + p.name)
      b.onclick = () => showPlate(p, b)
    }
  $('compare').hidden = !version.compareTo
  $('compare').textContent = 'Сравнить с ' + version.compareTo
  $('forces').hidden = !version.load
  if (version.load) $('force').value = version.load.newtons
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
    if (k === 'travel') return travel(+$('travel').value, true)
    $('travel').value = position = 0
    $('collision').textContent = ''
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
  dimensions: { ...dimensions },
  dirty,
  mode,
  position,
  collision: $('collision').textContent,
  paths:
    mode && mode !== 'compare'
      ? overlay.slice(2).map((p) => (p.visible ? p.geometry.drawRange.count / 2 : 0))
      : [],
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
    preview: p.geometry !== cache.get(p.userData.file),
    at: mm(p.position),
    matrix: p.matrixWorld.toArray(),
    triangles: p.geometry.attributes.position.count / 3,
  })),
})
document.body.dataset.ready = 'true'
