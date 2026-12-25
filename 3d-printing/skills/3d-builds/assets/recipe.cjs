const { primitives, booleans, geometries } = require('@jscad/modeling')

// Restricted SolidCraft subset. Treat all identifiers as data.
function mesh(recipe, values) {
  let solid
  for (const { command, params: p } of recipe) {
    const size = (n) => {
      const value = typeof n === 'number' ? n : values[n]
      if (!Number.isFinite(value) || value <= 0 || value > 1000) throw Error('Invalid size ' + n)
      return value
    }
    const height = size(p.height)
    const shape =
      command === 'solid.box'
        ? primitives.cuboid({ size: [size(p.length), size(p.width), height], center: p.center })
        : primitives.cylinder({
            radius: size(p.diameter) / 2,
            height,
            segments: 96,
            center: [p.base[0], p.base[1], p.base[2] + height / 2],
          })
    solid =
      p.operation === 'new'
        ? shape
        : (p.operation === 'join' ? booleans.union : booleans.subtract)(solid, shape)
  }
  const pos = []
  for (const { vertices: v } of geometries.geom3.toPolygons(solid))
    for (let i = 2; i < v.length; i++) pos.push(...v[0], ...v[i - 1], ...v[i])
  if (!pos.length || !pos.every(Number.isFinite)) throw Error('Empty or invalid preview')
  return new Float32Array(pos)
}
module.exports = { mesh }
