// Feed a text-only agent local measurements without exposing another design or a browser.
const fs = require('node:fs')
const path = require('node:path')
const { STLLoader } = require('three/addons/loaders/STLLoader.js')
if (!process.argv[2]) throw Error('node inventory.cjs PART.stl ...')
for (const name of process.argv.slice(2)) {
  if (!/\.stl$/i.test(name) || !fs.lstatSync(name).isFile()) throw Error('Expected STL')
  const buf = fs.readFileSync(name)
  const geometry = new STLLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length))
  geometry.computeBoundingBox()
  const { min, max } = geometry.boundingBox
  const ends = [min, max].map(v => v.toArray().map(n => +n.toFixed(5)))
  if (!ends.flat().every(Number.isFinite)) throw Error('Invalid bounds')
  console.log(JSON.stringify({ file: path.basename(name), localBoundsXYZmm: ends }))
}
