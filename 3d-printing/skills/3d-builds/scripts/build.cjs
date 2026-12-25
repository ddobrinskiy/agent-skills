const fs = require('node:fs'),
  path = require('node:path')
const { createHash } = require('node:crypto')
const { z } = require('zod')
const esbuild = require('esbuild')
const { STLLoader } = require('three/addons/loaders/STLLoader.js')
const text = z.string().trim().min(1).max(1000)
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/)
const vector = z.tuple([z.number(), z.number(), z.number()])
const file = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(sc|step|stl|3mf)$/i)
const motion = z
  .strictObject({
    label: text,
    part: id,
    delta: vector.default([0, 0, 0]),
    pivot: vector.default([0, 0, 0]),
    axis: vector.refine((v) => Math.hypot(...v) > 0).default([0, 1, 0]),
    degrees: z.number().default(0),
  })
  .refine((m) => m.degrees || Math.hypot(...m.delta), 'motion must move')
const { recipe, parameters, commands } = require('./recipe.cjs')
const { mesh } = require('../assets/recipe.cjs')
const part = z.strictObject({
  id,
  name: text,
  recipe: recipe.optional(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  file: file.regex(/\.stl$/i),
  note: text.optional(),
  rotate: vector.default([0, 0, 0]),
  at: vector.default([0, 0, 0]),
  explode: vector.default([0, 0, 0]),
})
const plate = z.strictObject({
  name: text,
  url: z.string().regex(/^https:\/\/slicer\.gnez\.do\/p\/[a-zA-Z0-9_-]+$/),
  minutes: z.number().positive().optional(),
  gcode: z
    .string()
    .regex(/^[A-Za-z0-9_-][A-Za-z0-9_.-]*\.gcode$/)
    .optional(),
  grams: z.number().positive().optional(),
})
const items = z.array(text).min(1)
const version = z.strictObject({
  label: text,
  summary: text,
  parts: z.array(part).min(1),
  checks: items,
  steps: items,
  motion: motion.optional(),
  parameters: parameters.default([]),
  compareTo: text.optional(),
  load: z
    .strictObject({
      point: vector,
      direction: vector.refine((v) => Math.hypot(...v) > 0),
      newtons: z.number().positive(),
      armMM: z.number().positive(),
    })
    .optional(),
  files: z.array(file).default([]),
  plates: z.array(plate).default([]),
  cad: z
    .string()
    .regex(
      /^https:\/\/(dash\.sso\.gnez\.do\/solidcraft\/\?project=[\w-]+(&design=[\w-]+)?|solidcraft\.sso\.gnez\.do\/[\w-]+(\/[\w-]+)?)$/,
    )
    .optional(),
})
const schema = z.strictObject({
  schema: z.literal(1),
  id,
  title: text,
  versions: z.array(version).min(1),
})
function unique(values) {
  if (new Set(values).size !== values.length) throw Error('Duplicate labels or part IDs')
}
function build(input, out, fit) {
  const doc = schema.parse(JSON.parse(fs.readFileSync(input, 'utf8')))
  unique(doc.versions.map((v) => v.label))
  const files = new Map(),
    geometry = {},
    beds = {},
    diffs = {},
    assets = {}
  function read(name) {
    if (files.has(name)) return files.get(name)
    const source = path.resolve(path.dirname(input), name)
    if (!fs.lstatSync(source).isFile()) throw Error('Expected regular file: ' + name)
    const bytes = fs.readFileSync(source)
    if (!bytes.length) throw Error('Empty file: ' + name)
    files.set(name, bytes)
    assets[name] = { sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length }
    return bytes
  }
  for (const v of doc.versions) {
    unique(v.parameters.map((p) => p.id))
    for (const param of v.parameters)
      if (!v.parts.some((p) => p.recipe?.some((s) => Object.values(s.params).includes(param.id))))
        throw Error('Unused dimension')
    if (v.compareTo) {
      const other = doc.versions.find((o) => o.label === v.compareTo)
      if (!other || other === v) throw Error('Invalid comparison')
    }
    for (const plate of v.plates)
      if (plate.gcode) {
        const parsed = require('./bed.cjs').bed(read(plate.gcode))
        const info = parsed.info
        if (
          (plate.minutes && Math.abs(plate.minutes - info.minutes) > 1) ||
          (plate.grams && Math.abs(plate.grams - info.grams) > 0.02)
        )
          throw Error('Wrong slice metrics')
        Object.assign(plate, info)
        beds[plate.gcode] = parsed
      }
    unique(v.parts.map((p) => p.id))
    if (v.motion && !v.parts.some((p) => p.id === v.motion.part)) throw Error('Unknown moving part')
    v.files.forEach(read)
    for (const { file: name, recipe: ops } of v.parts) {
      const bytes = read(name)
      const g = new STLLoader().parse(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      )
      const pos = g.attributes.position
      if (!pos.count || pos.count % 3 || !pos.array.every(Number.isFinite))
        throw Error('Invalid STL: ' + name)
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      if (min.toArray().some((a, i) => a >= max.getComponent(i))) throw Error('Flat STL: ' + name)
      Object.assign(assets[name], { triangles: pos.count / 3, boundsMM: [min.toArray(), max.toArray()] })
      if (ops) {
        commands(v.parameters, ops)
        const values = Object.fromEntries(v.parameters.map((p) => [p.id, p.value]))
        const coords = mesh(ops, values)
        for (let i = 0; i < 3; i++) {
          let low = Infinity,
            high = -Infinity
          for (let j = i; j < coords.length; j += 3) {
            low = Math.min(low, coords[j])
            high = Math.max(high, coords[j])
          }
          if (Math.abs(low - min.getComponent(i)) > 0.05 || Math.abs(high - max.getComponent(i)) > 0.05)
            throw Error('Preview/STL bounds differ')
        }
        for (const p of v.parameters)
          for (const edge of [p.min, p.max]) mesh(ops, { ...values, [p.id]: edge })
      }
      geometry[name] = Buffer.from(pos.array.buffer).toString('base64')
    }
  }
  for (const [index, v] of doc.versions.entries())
    if (v.compareTo) {
      const other = doc.versions.find((o) => o.label === v.compareTo)
      const result = require('node:child_process').spawnSync(
        'uv',
        ['run', path.join(__dirname, 'compare.py'), path.dirname(input)],
        { input: JSON.stringify([v, other]), encoding: 'utf8', maxBuffer: 64000000 },
      )
      if (result.status !== 0) throw Error(result.stderr || result.error)
      const diff = JSON.parse(result.stdout)
      diffs[index] = diff
      v.difference = { addedMM3: diff.added.mm3, removedMM3: diff.removed.mm3 }
    }
  const base = path.join(__dirname, '../assets')
  const bundle = esbuild.buildSync({
    entryPoints: [path.join(base, 'viewer.js')],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
    legalComments: 'inline',
    nodePaths: [path.join(__dirname, '../node_modules')],
  }).outputFiles[0].text
  if (fit) {
    const job = require('node:child_process').spawnSync(
      'uv',
      ['run', path.join(__dirname, 'fit.py'), '-', path.dirname(input)],
      { input: JSON.stringify({ ...doc, assets }), encoding: 'utf8' },
    )
    if (job.status !== 0) throw Error(job.error?.message || job.stderr + '\n' + job.stdout)
    const result = JSON.parse(job.stdout)
    doc.versions.forEach((v, i) => {
      v.fit = result[i]
    })
  }
  const manifest = JSON.stringify({ ...doc, assets }, null, 2)
  const data = JSON.stringify({ doc: JSON.parse(manifest), geometry, beds, diffs }).replaceAll(
    '<',
    '\\u003c',
  )
  const html = fs
    .readFileSync(path.join(base, 'page.html'), 'utf8')
    .replace('/*STYLE*/', () => fs.readFileSync(path.join(base, 'style.css'), 'utf8'))
    .replace('/*APP*/', () => 'const payload=' + data + ';\n' + bundle)
  fs.mkdirSync(out)
  fs.writeFileSync(path.join(out, 'index.html'), html)
  fs.writeFileSync(path.join(out, 'manifest.json'), manifest + '\n')
  for (const name of new Set(doc.versions.flatMap((v) => v.files)))
    fs.writeFileSync(path.join(out, name), files.get(name))
  console.log(JSON.stringify({ id: doc.id, out, versions: doc.versions.length, assets }))
}
try {
  if (process.argv.length !== 4 && !(process.argv.length === 5 && process.argv[4] === '--fit'))
    throw Error('node build.cjs build.json NEW_DIRECTORY [--fit]')
  build(...process.argv.slice(2))
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
