// PancakeSlicer text G-code, XY plane. Keep printable paths only, packed in 0.01 mm units.
function bed(bytes) {
  const raw = bytes.toString()
  const field = (key) =>
    raw
      .split('; ' + key + ' = ')[1]
      ?.split(/\r?\n/)[0]
      .trim()
  const time = field('estimated printing time (normal mode)')
  const seconds = [...(time || '').matchAll(/(\d+)\s*([dhms])/g)].reduce(
    (s, [, n, u]) => s + n * { d: 86400, h: 3600, m: 60, s: 1 }[u],
    0,
  )
  const grams = Number(field('total filament used [g]'))
  const material = field('filament_type')
  const area = field('printable_area') || field('bed_shape')
  if (!seconds || !(grams > 0) || !material || area !== '0x0,250x0,250x210,0x210')
    throw Error('Missing MK4S slice metadata')
  const coords = [],
    layers = []
  let x = 0,
    y = 0,
    e = 0,
    relative = false,
    mode = '',
    layer
  function add(X, Y) {
    const xy = [x, y, X, Y].map((n) => Math.round(n * 100))
    if (xy.some((n) => !Number.isFinite(n) || n < 0 || n > 25000) || xy[1] > 21000 || xy[3] > 21000)
      throw Error('Extrusion outside plate')
    const support = /support/i.test(mode)
    coords.push(...xy)
    if (support) coords[coords.length - 4] |= 32768
    if (support) layer.supports++
    x = X
    y = Y
  }
  for (const rawLine of raw.split(/\r?\n/)) {
    if (rawLine.startsWith(';Z:')) {
      layer = { z: Number(rawLine.slice(3)), start: coords.length / 4, supports: 0 }
      if (!(layer.z > 0 && layer.z <= 220)) throw Error('Invalid layer')
      layers.push(layer)
    }
    if (rawLine.startsWith(';TYPE:')) mode = rawLine.slice(6)
    const line = rawLine.split(';')[0].trim()
    if (!line) continue
    const [op, ...fields] = line.split(/\s+/)
    if (op === 'M83') relative = true
    if (op === 'M82') relative = false
    if (['G91', 'G18', 'G19', 'G20'].includes(op) && layer && mode !== 'Custom')
      throw Error('Unsupported motion ' + op)
    if (!['G0', 'G1', 'G2', 'G3', 'G92'].includes(op)) continue
    const p = Object.fromEntries(fields.map((s) => [s[0], Number(s.slice(1))]))
    const X = p.X ?? x,
      Y = p.Y ?? y
    const extrudes = p.E !== undefined && p.E > (relative ? 0 : e)
    if (p.E !== undefined) e = p.E
    if (
      layer &&
      mode &&
      mode !== 'Custom' &&
      extrudes &&
      op !== 'G92' &&
      (X !== x || Y !== y || p.I !== undefined)
    ) {
      if (op === 'G2' || op === 'G3') {
        if (p.R !== undefined) throw Error('Expected I/J arcs')
        const cx = x + (p.I || 0),
          cy = y + (p.J || 0),
          r = Math.hypot(x - cx, y - cy)
        const a = Math.atan2(y - cy, x - cx)
        let angle = Math.atan2(Y - cy, X - cx) - a
        if (op === 'G2' && angle >= 0) angle -= 2 * Math.PI
        if (op === 'G3' && angle <= 0) angle += 2 * Math.PI
        const steps = Math.ceil(Math.abs(angle) / Math.min(0.4, Math.sqrt(0.32 / r)))
        if (!(steps > 0 && steps <= 5000)) throw Error('Invalid arc')
        for (let i = 1; i < steps; i++) {
          const t = a + (angle * i) / steps
          add(cx + r * Math.cos(t), cy + r * Math.sin(t))
        }
      }
      add(X, Y)
    }
    x = X
    y = Y
  }
  if (!layers.length || !coords.length) throw Error('No PancakeSlicer paths')
  const data = Buffer.from(new Uint16Array(coords).buffer).toString('base64')
  return {
    data,
    layers,
    info: {
      material,
      minutes: Math.ceil(seconds / 60),
      grams,
      seconds,
      layers: layers.length,
      segments: coords.length / 4,
      supports: layers.reduce((s, l) => s + l.supports, 0),
    },
  }
}
module.exports = { bed }
