const fs = require('node:fs'),
  path = require('node:path')
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const csp =
  "sandbox allow-same-origin allow-scripts; default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'none'; connect-src https://files.sso.gnez.do/api/3d-feedback; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
function findBrowser() {
  if (process.env.CHROME) return process.env.CHROME
  const root = '/nix/store'
  if (!fs.existsSync(root)) return undefined
  return fs
    .readdirSync(root)
    .filter((n) => /^[a-z0-9]+-chromium-[0-9.]+$/.test(n))
    .sort((a, b) => parseInt(b.split('-')[2]) - parseInt(a.split('-')[2]))
    .map((n) => path.join(root, n, 'bin/chromium'))
    .find((name) => fs.existsSync(name))
}
async function check(browser, root, phone) {
  const doc = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json')))
  const page = await browser.newPage(
    phone
      ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1310, height: 820 } },
  )
  page.setDefaultTimeout(4500)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const sent = []
  const url = 'https://files.sso.gnez.do/2026-12-25/3d-preview/'
  await page.route('**/*', (r) =>
    r.request().url() === url
      ? r.fulfill({
          path: path.join(root, 'index.html'),
          contentType: 'text/html',
          headers: { 'Content-Security-Policy': csp },
        })
      : r.request().url() === 'https://files.sso.gnez.do/api/3d-feedback'
        ? (() => {
            sent.push(r.request().postDataJSON())
            return r.fulfill({ status: 201, json: { receipt: 'c'.repeat(24) } })
          })()
        : r.abort(),
  )
  const state = () => page.evaluate(() => window.buildState())
  const click = (id) => page.locator('#' + id)[phone ? 'tap' : 'click']()
  const slide = (id, n) =>
    page.locator('#' + id).evaluate((e, x) => {
      e.value = x
      e.dispatchEvent(new Event('input'))
    }, n)
  try {
    await page.goto(url)
    await page.waitForSelector('body[data-ready]')
    for (const [i, v] of doc.versions.entries()) {
      if (i) await page.selectOption('#version', String(i))
      assert.equal((await state()).version, v.label)
      assert.equal((await state()).parts.length, v.parts.length)
      await click('design')
      assert(
        await page.evaluate(() =>
          [document.documentElement, document.querySelector('article')].every(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
        ),
        'horizontal overflow',
      )
      for (const key of ['front', 'side', 'top', 'iso']) {
        await click(key)
        assert.equal((await state()).view, key)
      }
      const orig = (await state()).parts
      if (v.compareTo) {
        await click('compare')
        assert.equal((await state()).mode, 'compare')
        assert.match(await page.textContent('#diff'), /мм³/)
        await slide('opacity', 45)
        await click('compare')
        assert.equal((await state()).mode, '')
      }
      for (const p of v.parameters || []) {
        const id = 'param-' + p.id
        const alt = p.value !== p.min ? p.min : p.max
        await slide(id, alt)
        const edit = await state()
        assert.equal(edit.dimensions[p.id], alt)
        assert(edit.dirty)
        assert(!(await page.isVisible('#summary')))
        assert(edit.parts.some((part) => part.preview))
        await click('restore')
        assert.deepEqual((await state()).parts, orig)
        assert(!(await state()).dirty)
      }
      if (await page.isVisible('#explode')) {
        await slide('explode', 100)
        assert.notDeepEqual((await state()).parts, orig)
        await slide('explode', 0)
      }
      await page.selectOption('#cut', 'Z')
      await slide('plane', 45)
      if (process.env.SHOTS)
        await page.screenshot({
          path: path.join(
            process.env.SHOTS,
            doc.id + '-' + i + '-' + (phone ? 'phone' : 'desktop') + '.png',
          ),
        })
      await page.selectOption('#cut', '')
      await click('test')
      if (v.motion) {
        await slide('travel', 73)
        assert.notDeepEqual((await state()).parts, orig)
        await slide('travel', 100)
        await slide('travel', 0)
        assert.deepEqual((await state()).parts, orig)
      }
      if (v.load) {
        await slide('force', 50)
        assert((await page.textContent('#moment')).includes(String((50 * v.load.armMM) / 1000)))
      }
      await click('make')
      for (const [index, p] of v.plates.filter((p) => p.gcode).entries()) {
        const button = page.locator('#plates button').nth(index)
        await button.click()
        const plate = await state()
        assert.equal(plate.mode, p.gcode)
        assert.deepEqual(plate.paths, [p.segments - p.supports, p.supports])
        if (p.supports) {
          await click('supports')
          assert.equal((await state()).paths[1], 0)
        }
        await slide('layer', 1)
        const paths = (await state()).paths
        assert(paths[0] + paths[1] > 0 && paths[0] + paths[1] < p.segments)
        await button.click()
        assert.equal((await state()).mode, '')
      }

      assert.equal(await page.locator('#steps li').count(), v.steps.length)
      assert.deepEqual(
        await page.locator('#links a').evaluateAll((as) => as.map((a) => a.href)),
        [v.cad, ...v.plates.map((p) => p.url)].filter(Boolean),
      )
      if (v.files.length) {
        await page.locator('#links button').first().click()
        assert.equal(await page.locator('#links textarea').inputValue(), url + v.files[0])
      }
      await click('design')
      await page.locator('.part').first().click()
      assert.equal((await state()).selected, v.parts[0].id)
    }
    const rect = await page.locator('canvas').boundingBox(),
      x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    const press = (a, b) => (phone ? page.touchscreen.tap(a, b) : page.mouse.click(a, b))
    await click('pin')
    let hit
    for (const dy of [0, -0.08, 0.08, -0.16, 0.16]) {
      for (const dx of [0, -0.15, 0.15, -0.3, 0.3]) {
        const coords = [x + dx * rect.width, y + dy * rect.height]
        await press(...coords)
        if ((await state()).points === 1) {
          hit = coords
          break
        }
      }
      if (hit) break
    }
    assert(hit, 'No selectable surface')
    await page.fill('#change', 'Примерить')
    await click('copy')
    const req = JSON.parse(await page.inputValue('#request'))
    const last = doc.versions.at(-1),
      part = last.parts.find((p) => p.id === req.part)
    assert.equal(req.sha256, doc.assets[part.file].sha256)
    assert.equal(req.change, 'Примерить')
    assert(
      req.localMM.every(
        (n, i) =>
          n >= doc.assets[part.file].boundsMM[0][i] - 0.01 &&
          n <= doc.assets[part.file].boundsMM[1][i] + 0.01,
      ),
    )
    await click('send')
    await page.locator('#receipt').filter({ hasText: 'cccccccc' }).waitFor()
    assert.deepEqual(sent, [req])
    assert.equal(req.publication, new URL(url).pathname)
    await click('measure')
    await press(...hit)
    await press(hit[0] + 4, hit[1])
    assert.equal((await state()).points, 2)
    assert.match(await page.textContent('#readout'), /≈ [0-9.]+ мм/)
    if (!phone) {
      const mouse = page.mouse
      async function drag(button, key) {
        if (key) await page.keyboard.down(key)
        await mouse.move(x, y)
        await mouse.down({ button })
        await mouse.move(x + 42, y + 29, { steps: 4 })
        await mouse.up({ button })
        if (key) await page.keyboard.up(key)
      }
      const base = await state()
      await drag('right')
      assert.notDeepEqual((await state()).camera, base.camera)
      await click('reset')
      await drag('middle', 'Shift')
      assert.notDeepEqual((await state()).camera, base.camera)
      await click('reset')
      await drag('middle')
      assert.notDeepEqual((await state()).target, base.target)
      await mouse.dblclick(x, y, { button: 'middle' })
      assert.deepEqual((await state()).target, base.target)
      await mouse.move(x + 100, y)
      await mouse.wheel(0, -100)
      await page.waitForTimeout(120)
      assert((await state()).zoom > 1)
      assert.notDeepEqual((await state()).target, base.target)
      await click('reset')
      for (const event of [
        { deltaX: 3, deltaY: 5 },
        { deltaY: 8, shiftKey: true },
        { deltaY: -5, ctrlKey: true },
      ]) {
        const before = await state()
        await page.dispatchEvent('canvas', 'wheel', { clientX: x, clientY: y, ...event })
        const attr = event.ctrlKey ? 'zoom' : event.shiftKey ? 'camera' : 'target'
        assert.notDeepEqual((await state())[attr], before[attr])
      }
    }
    assert.deepEqual(errors, [])
    console.log(JSON.stringify({ id: doc.id, versions: doc.versions.length, phone, ok: true }))
  } catch (e) {
    console.error(errors)
    throw e
  } finally {
    await page.close()
  }
}
;(async () => {
  if (process.argv.length < 3) throw Error('node check.cjs OUTPUT ...')
  const browser = await chromium.launch({
    executablePath: findBrowser(),
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    for (const root of process.argv.slice(2))
      for (const phone of [false, true]) await check(browser, root, phone)
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
