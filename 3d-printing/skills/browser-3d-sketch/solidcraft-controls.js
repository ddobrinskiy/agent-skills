// Orthographic Three.js viewer, Y up. Keep OrbitControls for touchscreen gestures.
import {Vector3, Spherical, MathUtils} from 'three'

export function solidcraftControls(controls, home) {
  const camera = controls.object, canvas = controls.domElement
  if (!camera.isOrthographicCamera) throw Error('Expected an orthographic camera')
  controls.enableDamping = false
  controls.minPolarAngle = 0.0001
  controls.maxPolarAngle = Math.PI - 0.0001
  controls.screenSpacePanning = true
  controls.zoomToCursor = true
  const controller = new AbortController()
  const listen = (type, fn) => canvas.addEventListener(type, fn, {
    capture: true, passive: false, signal: controller.signal
  })
  let drag, click, lastSwipe = -Infinity
  function move(dx, dy) {
    camera.updateMatrixWorld()
    const offset = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
      .multiplyScalar(-dx * (camera.right-camera.left) / canvas.clientWidth / camera.zoom)
    offset.addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 1),
      dy * (camera.top-camera.bottom) / canvas.clientHeight / camera.zoom)
    camera.position.add(offset)
    controls.target.add(offset)
    controls.update()
  }
  function orbit(dx, dy) {
    const s = new Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    s.theta -= dx * .008
    s.phi = MathUtils.clamp(s.phi - dy * .008, controls.minPolarAngle, controls.maxPolarAngle)
    camera.position.setFromSpherical(s).add(controls.target)
    controls.update()
  }
  function zoom(x, y, ratio) {
    const r = canvas.getBoundingClientRect()
    const v = new Vector3(2*(x-r.left)/r.width-1, 1-2*(y-r.top)/r.height, 0)
    camera.updateMatrixWorld()
    const anchor = v.clone().unproject(camera)
    camera.zoom = MathUtils.clamp(camera.zoom * ratio, controls.minZoom, controls.maxZoom)
    camera.updateProjectionMatrix()
    anchor.sub(v.unproject(camera))
    camera.position.add(anchor)
    controls.target.add(anchor)
    controls.update()
  }
  listen('contextmenu', e => e.preventDefault())
  listen('pointerdown', e => {
    if (e.pointerType !== 'mouse') return
    e.stopImmediatePropagation()
    if (![1,2].includes(e.button) || drag) return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const action = e.button === 2 ? 'orbit' : e.shiftKey ? (e.ctrlKey ? 'zoom' : 'orbit') : 'pan'
    drag = {id:e.pointerId, action, startX:e.clientX, startY:e.clientY, x:e.clientX, y:e.clientY, travel:0}
  })
  listen('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    e.stopImmediatePropagation()
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y
    drag.travel += Math.hypot(dx,dy)
    if (drag.action === 'orbit') orbit(dx,dy)
    if (drag.action === 'pan') move(dx,dy)
    if (drag.action === 'zoom') zoom(drag.startX,drag.startY,Math.exp(-dy*.01))
    drag.x=e.clientX
    drag.y=e.clientY
  })
  for (const type of ['pointerup','pointercancel','lostpointercapture']) listen(type, e => {
    if (!drag || drag.id !== e.pointerId) return
    if (type === 'pointerup' && drag.action === 'pan' && drag.travel < 4) {
      if (click && e.timeStamp-click.t < 400 && Math.hypot(e.clientX-click.x,e.clientY-click.y)<6) {
        home()
        click=null
      } else click={t:e.timeStamp,x:e.clientX,y:e.clientY}
    } else click=null
    drag=null
  })
  listen('wheel', e => {
    e.stopImmediatePropagation()
    e.preventDefault()
    const swipe = !e.ctrlKey && e.deltaMode === 0 &&
      (e.timeStamp-lastSwipe < 100 || e.deltaX !== 0 || Math.abs(e.deltaY)<40)
    lastSwipe = swipe ? e.timeStamp : -Infinity
    if (swipe) return (e.shiftKey ? orbit : move)(-e.deltaX,-e.deltaY)
    const unit = e.deltaMode===1 ? 40 : e.deltaMode===2 ? canvas.clientHeight : 1
    if (e.deltaX) move(-e.deltaX*unit,0)
    if (e.deltaY) zoom(e.clientX,e.clientY,Math.exp(-e.deltaY*unit*(e.ctrlKey ? .01 : .0015)))
  })
  return () => controller.abort()
}
