const assert = require('node:assert/strict')
const { commands } = require('./recipe.cjs')
const { mesh } = require('../assets/recipe.cjs')
const { bed } = require('./bed.cjs')
const params = [{ id: 'D', label: 'Diameter', min: 2, max: 6, value: 4, step: 1 }]
const block = {
  command: 'solid.box',
  params: { length: 20, width: 15, height: 3, center: [0, 0, 1.5], operation: 'new' },
}
const hole = {
  command: 'solid.cylinder',
  params: { diameter: 'D', height: 5, base: [0, 0, -1], operation: 'cut' },
}
const ops = [block, hole]
assert.equal(commands(params, ops).commands[0].params.expression, '4 mm')
assert.notDeepEqual(mesh(ops, { D: 2 }), mesh(ops, { D: 6 }))
assert.throws(() => commands([], ops))
assert.throws(() => commands(params, [hole]))
assert.throws(() => commands(params, [block, { command: 'file.read', params: {} }]))
assert.throws(() => commands([{ ...params[0], value: 9 }], ops))
assert.throws(() =>
  commands(params, [block, { ...hole, params: { ...hole.params, diameter: 'D + 1' } }]),
)
const sample = `; printable_area = 0x0,250x0,250x210,0x210
; filament_type = PETG
; estimated printing time (normal mode) = 2h 5m 5s
; total filament used [g] = 4
;Z:0.2
;TYPE:Outer wall
M82
G1 X1 Y2
G1 X2 Y2 E1
G1 X2 Y3 E1
G92 E0
;TYPE:Support interface
G1 X2 Y4 E1
;Z:0.4
M83
;TYPE:Inner wall
G3 X4 Y4 I1 J0 E1`
const job = bed(Buffer.from(sample))
assert.equal(job.info.seconds, 7505)
assert.equal(job.info.supports, 1)
assert.equal(job.layers[1].start, 2)
assert(job.info.segments > 5)
assert.throws(() => bed(Buffer.from(sample.replace('X2 Y4', 'X260 Y4'))))
assert.throws(() => bed(Buffer.from('G1 X1')))
console.log('Recipe and plate parser checks passed')
