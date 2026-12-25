import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const arrays = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
export const floats = (s) => new Float32Array(arrays(s))
export function geometryOf(pos) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.computeVertexNormals()
  g.computeBoundingBox()
  return g
}
export function dispose(objects, scene) {
  for (const obj of objects) {
    scene.remove(obj)
    obj.geometry?.dispose()
    obj.material?.dispose()
  }
}
export function comparison(parts, diff) {
  const objects = parts.map((p) => {
    const ghost = new T.Mesh(
      p.geometry.clone(),
      new T.MeshStandardMaterial({
        color: 0x729396,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    )
    ghost.applyMatrix4(p.matrixWorld)
    return ghost
  })
  for (const [item, color] of [
    [diff.added, 0x098561],
    [diff.removed, 0xe76337],
  ]) {
    if (item.data)
      objects.push(
        new T.Mesh(
          geometryOf(floats(item.data)),
          new T.MeshStandardMaterial({ color, transparent: true, opacity: 0.82, side: T.DoubleSide }),
        ),
      )
  }
  return objects
}
export function plate(job) {
  const coords = new Uint16Array(arrays(job.data))
  const lines = [[], []],
    ends = []
  for (const [index, l] of job.layers.entries()) {
    const end = job.layers[index + 1]?.start ?? coords.length / 4
    for (let i = l.start * 4; i < end * 4; i += 4) {
      const support = coords[i] >> 15
      lines[support].push(
        (coords[i] & 32767) / 100,
        l.z,
        -coords[i + 1] / 100,
        coords[i + 2] / 100,
        l.z,
        -coords[i + 3] / 100,
      )
    }
    ends.push(lines.map((a) => a.length / 3))
  }
  const board = new T.Mesh(
    new T.BoxGeometry(250, 1, 210),
    new T.MeshStandardMaterial({ color: 0xd9e1d8 }),
  )
  board.position.set(125, -0.55, -105)
  const grid = []
  for (let i = 0; i <= 250; i += 10) grid.push(i, 0, 0, i, 0, -210)
  for (let i = 0; i <= 210; i += 10) grid.push(0, 0, -i, 250, 0, -i)
  const line = (data, color) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(data, 3))
    return new T.LineSegments(g, new T.LineBasicMaterial({ color }))
  }
  const paths = lines.map((l, i) => line(l, i ? 0xf27626 : 0x115e52))
  const objects = [board, line(grid, 0xb5c4ba), ...paths]
  return {
    objects,
    show(index, supports) {
      paths.forEach((p, i) => p.geometry.setDrawRange(0, ends[index][i]))
      paths[1].visible = supports
    },
  }
}
const trees = new WeakMap()
function tree(g) {
  if (!trees.has(g)) trees.set(g, new MeshBVH(g, { indirect: true }))
  return trees.get(g)
}
export function contact(moving, parts) {
  const inverse = moving.matrixWorld.clone().invert()
  for (const p of parts) {
    if (p === moving) continue
    const transform = inverse.clone().multiply(p.matrixWorld)
    if (
      tree(moving.geometry).bvhcast(tree(p.geometry), transform, {
        intersectsTriangles: (a, b) => a.intersectsTriangle(b),
      })
    )
      return p.userData.name
  }
}
