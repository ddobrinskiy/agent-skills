const { z } = require('zod')
const ref = z
  .string()
  .regex(/^[A-Za-z][A-Za-z0-9]{0,40}$/)
  .refine((k) => !(k in Object.prototype))
const num = z.number().positive().max(1000)
const size = z.union([num, ref])
const xyz = z.array(z.number().min(-1000).max(1000)).length(3)
const operation = z.enum(['new', 'join', 'cut'])
const recipe = z
  .array(
    z.discriminatedUnion('command', [
      z.strictObject({
        command: z.literal('solid.box'),
        params: z.strictObject({ length: size, width: size, height: size, center: xyz, operation }),
      }),
      z.strictObject({
        command: z.literal('solid.cylinder'),
        params: z.strictObject({ diameter: size, height: size, base: xyz, operation }),
      }),
    ]),
  )
  .min(1)
  .max(40)
  .refine((r) => r.every((op, i) => (op.params.operation === 'new') === (i === 0)))
const parameters = z
  .array(
    z
      .strictObject({
        id: ref,
        label: z.string().min(1).max(120),
        min: num,
        max: num,
        value: num,
        step: num,
      })
      .refine(
        (p) =>
          p.min < p.max &&
          p.min <= p.value &&
          p.value <= p.max &&
          [p.value, p.max].every(
            (x) => Math.abs((x - p.min) / p.step - Math.round((x - p.min) / p.step)) < 1e-6,
          ),
      ),
  )
  .max(10)
function commands(params, ops) {
  const list = parameters.parse(params),
    steps = recipe.parse(ops)
  const ids = new Set(list.map((p) => p.id))
  const refs = new Set(
    steps.flatMap((s) =>
      Object.entries(s.params)
        .filter(([k, v]) => k !== 'operation' && typeof v === 'string')
        .map(([, v]) => v),
    ),
  )
  if (ids.size !== list.length || [...refs].some((k) => !ids.has(k)))
    throw Error('Parameter contract mismatch')
  return {
    commands: [
      ...list.map((p) => ({
        command: 'parameters.add',
        params: { name: p.id, expression: p.value + ' mm' },
      })),
      ...steps,
    ],
  }
}
module.exports = { parameters, recipe, commands }
if (require.main === module) {
  const fs = require('node:fs')
  const [input, label, id, overrides = '{}'] = process.argv.slice(2)
  const doc = JSON.parse(fs.readFileSync(input, 'utf8'))
  const v = (doc.build || doc).versions.find((x) => x.label === label)
  const values = JSON.parse(overrides)
  if (Object.keys(values).some((k) => !v.parameters.some((p) => p.id === k)))
    throw Error('Unknown parameter')
  const plan = commands(
    v.parameters.map((p) => ({ ...p, value: Object.hasOwn(values, p.id) ? values[p.id] : p.value })),
    v.parts.find((p) => p.id === id).recipe,
  )
  console.log(JSON.stringify(plan, null, 2))
}
