// Convert a tool-free response to data only. Review and export the CAD before slicing.
const { z } = require('zod')
const fs = require('node:fs')
const { commands } = require('./recipe.cjs')
const { createHash } = require('node:crypto')
const { join } = require('node:path')
const point = z.strictObject({
  x: z.number().min(0).max(250),
  y: z.number().min(0).max(210),
  z: z.literal(0),
  rot: z.number(),
  printable: z.literal(true),
})
const one = z.strictObject({
  file: z.literal('model.stl'),
  name: z.string().min(1).max(120),
  extruder: z.literal(0),
  instances: z.tuple([point]),
})
const temp = (low, high) =>
  z
    .string()
    .regex(/^[0-9]+$/)
    .refine((n) => +n >= low && +n <= high)
const spec = z.strictObject({
  printer: z.literal('Prusa MK4S 0.4 nozzle'),
  process: z.literal('0.20mm SPEED'),
  filaments: z.tuple([z.literal('Generic PETG')]),
  output: z.literal('gcode'),
  settings: z.strictObject({
    layer_height: z.literal('0.2'),
    curr_bed_type: z.literal('Textured PEI Plate'),
    wall_loops: temp(1, 10),
    sparse_infill_density: z.string().regex(/^(100|[1-9]?[0-9])%$/),
    enable_support: z.enum(['0', '1']),
    nozzle_temperature: temp(220, 260),
    nozzle_temperature_initial_layer: temp(220, 260),
    textured_plate_temp: temp(60, 95),
    textured_plate_temp_initial_layer: temp(60, 95),
  }),
  plate: z.strictObject({ objects: z.tuple([one]) }),
})
const [file, dir, phase] = process.argv.slice(2)
if (!file || !dir || !['cad', 'slice'].includes(phase))
  throw Error('node blind.cjs ANSWER.json NEW_DIR cad|slice')
const { projectName, tradeoff, load_check, build, slicing } = JSON.parse(fs.readFileSync(file, 'utf8'))
const [v] = build.versions,
  [part] = v.parts
if (
  build.versions.length !== 1 ||
  v.parts.length !== 1 ||
  part.file !== 'model.stl' ||
  v.files ||
  v.cad ||
  v.plates ||
  v.compareTo ||
  !projectName ||
  !tradeoff ||
  !load_check
)
  throw Error('Expected one new unlinked solid with design rationale')
if (/PrusaSlicer|OrcaSlicer|Bambu Studio/i.test(JSON.stringify(build)))
  throw Error('Check slicer name in viewer instructions')
const plan = commands(v.parameters, part.recipe)
const request = spec.parse(slicing)
const write = (name, data) =>
  fs.writeFileSync(join(dir, name), JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })
if (phase === 'cad') {
  fs.mkdirSync(dir)
  write('model.json', plan)
  write('review.json', build)
  console.log(JSON.stringify({ projectName, tradeoff, load_check }))
} else {
  if (
    JSON.stringify(plan) !== JSON.stringify(JSON.parse(fs.readFileSync(join(dir, 'model.json'), 'utf8')))
  )
    throw Error('CAD changed')
  const sha256 = createHash('sha256')
    .update(fs.readFileSync(join(dir, 'model.stl')))
    .digest('hex')
  write('request.json', { ...request, files: [{ name: 'model.stl', sha256 }] })
}
