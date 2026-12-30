// A projected fabric grid. The wave height is illustrative, not a force measurement.
(() => {
  'use strict'

  const html = document.documentElement
  const stage = document.querySelector('.instrument')
  const canvas = document.getElementById('field')
  const button = document.querySelector('.field-button')
  const tip = stage.querySelector('.contact')
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const {sin, cos, exp, sqrt, PI, max, min, abs} = Math
  const clamp = (v, low, high) => max(low, min(v, high))
  const tau = 2 * PI
  const depth = .435
  const shear = .22
  const near = 2050
  let w, h, cx, cy, unit, pixelRatio, grid, cols, rows, offsetX, offsetY
  let energy, ink, dark, visible = true, paused
  let elapsed = 1.2, last = 0, frame = 0
  let pointer = null, spot = null, wave
  const disturbances = []
  const keyboard = {x: 0, z: 0}

  // Cache the camera projection and the fixed envelope once per size.
  function resize() {
    w = stage.clientWidth
    h = stage.clientHeight
    if (!w || !h) return
    cx = tip.offsetLeft
    cy = tip.offsetTop
    unit = w <= 760 ? min(w / 750, h / 550) : min(w / 1430, h / 730)
    // Restrict rasterisation to the visible part of the sheet on large displays.
    offsetX = canvas.offsetLeft
    offsetY = canvas.offsetTop
    const area = canvas.clientWidth * canvas.clientHeight
    pixelRatio = min(devicePixelRatio || 1, 2, sqrt(1350000 / area))
    canvas.width = Math.ceil(canvas.clientWidth * pixelRatio)
    canvas.height = Math.ceil(canvas.clientHeight * pixelRatio)
    const step = w <= 760 ? 14 : 12
    cols = 2 * Math.ceil(850 / step) + 1
    rows = 2 * Math.ceil(640 / step) + 1
    grid = []
    for (let j = 0; j < rows; j++) {
      const z = (j - (rows - 1) / 2) * step
      const p = 1 / (1 - z / near)
      for (let i = 0; i < cols; i++) {
        const x = (i - (cols - 1) / 2) * step
        const r = sqrt(x*x + z*z)
        const sx = (x + z * shear) * p
        const offscreen = cx + sx * unit < offsetX - 24 || cx + sx * unit > w + 24
        const fade = offscreen ? 0 : max(0, 1 - ((x - 70) / 750) ** 2 - (z / 619) ** 2)
        const weight = exp(-r * .004)
        const light = exp(-r*r / 12700)
        grid.push({
          x, z, r, sx, p, y: 0, fade, weight, light,
          base: (x * .012 + z * .006), drift: (x * .004 - z * .011),
          lift: (1 - light) * (35 + 33 * sin(.01 * x - .006 * z)),
          amplitude: (1 - light) * (16 + 30 * exp(-((x-400)**2) / 80000)),
          pressure: 1 - exp(-r*r / 4000),
          ring: sin(r * .036) * 23 * weight
        })
      }
    }
    spot = null
    scheme()
  }

  function scheme() {
    dark = html.dataset.theme === 'dark'
    paused = html.dataset.motion === 'paused'
    ink = dark ? '93,146,255' : '34,88,253'
    energy = dark ? '118,198,255' : '35,107,255'
    if (!grid) return
    render()
    schedule()
  }

  function updateGrid() {
    const phase = elapsed * 1.38
    const beat = 1.3 + .28 * sin(phase)
    for (const a of grid) {
      if (a.fade === 0) continue
      const wind = a.amplitude * (sin(a.base + elapsed * .62) + .64 * cos(a.drift - elapsed * .46))
      const ripple = a.pressure * (a.ring + sin(a.r * .031 - phase) * 24 * a.weight)
      let lift = wind + ripple + a.lift * .65 + a.pressure * 28 * a.weight * beat
      let active = 0
      if (spot) {
        const dx = spot.x - a.x
        const dz = spot.z - a.z
        const q = dx*dx + dz*dz
        if (q < 42000) {
          active = exp(-q/4900)
          lift -= spot.force * active
        }
      }
      for (const ripple of disturbances) {
        const dx = ripple.x - a.x
        const dz = ripple.z - a.z
        const diff = sqrt(dx*dx + dz*dz) - ripple.age * 240
        if (abs(diff) < 180) {
          const strength = exp(-diff*diff / 6300) * ripple.strength
          lift -= strength * cos(.041 * diff)
          active = max(active, strength / 75)
        }
      }
      a.y = (a.z * depth - lift) * a.p
      a.opacity = a.fade * min(1, .54 + .25 * sin(a.base + elapsed*.62) + .38*a.weight + active)
    }
  }

  function drawSurface() {
    // Two families of fine threads with a denser, brighter layer of sample points.
    ctx.lineWidth = .8
    ctx.lineJoin = 'round'
    for (let pass = 0; pass < 2; pass++) {
      const count = pass ? cols : rows
      const length = pass ? rows : cols
      const stride = pass ? cols : 1
      const opacity = pass ? .12 : .31
      for (let line = 0; line < count; line += pass ? 2 : 1) {
        const from = pass ? line : line * cols
        const center = grid[from + ((length-1) / 2) * stride]
        if (center.fade < .01) continue
        ctx.beginPath()
        let drawing = false
        for (let k = 0; k < length; k++) {
          const a = grid[from+k*stride]
          if (a.fade < .02) { drawing = false; continue }
          if (!drawing) ctx.moveTo(a.sx, a.y)
          else ctx.lineTo(a.sx, a.y)
          drawing = true
        }
        ctx.strokeStyle = 'rgba(' + ink + ',' + (center.fade * opacity) + ')'
        ctx.stroke()
      }
    }
    ctx.fillStyle = 'rgb(' + ink + ')'
    for (const a of grid) {
      if (a.fade < .015) continue
      const radius = (.85 + .76 * a.opacity + .4 * a.light) * a.p
      ctx.globalAlpha = min(1, a.opacity * 1.2)
      ctx.beginPath()
      ctx.arc(a.sx, a.y, radius, 0, tau)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function target(x, y, scale, t) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale * depth)
    const glow = ctx.createRadialGradient(0,0,0,0,0,123)
    glow.addColorStop(0, 'rgba(' + energy + ',.73)')
    glow.addColorStop(.39, 'rgba(' + energy + ',.24)')
    glow.addColorStop(1, 'rgba(' + energy + ',0)')
    ctx.fillStyle = glow
    ctx.fillRect(-124,-124,248,248)
    for (let i = 0; i < 3; i++) {
      const progress = (i / 3 + t * .19 + .1) % 1
      ctx.strokeStyle = 'rgba(' + ink + ',' + ((1 - progress) * .91) + ')'
      ctx.lineWidth = 2.4 - progress
      ctx.beginPath()
      ctx.arc(0,0,18 + 148 * progress,0,tau)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.ellipse(0,0,13,13,0,0,tau)
    ctx.fillStyle = '#defcff'
    ctx.shadowBlur = 15
    ctx.shadowColor = '#58d7ff'
    ctx.fill()
    ctx.restore()
  }

  function render() {
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.translate(cx - offsetX, cy - offsetY)
    ctx.scale(unit, unit)
    updateGrid()
    drawSurface()
    // Feather the grid without muting the contact point.
    ctx.save()
    ctx.scale(1, .47)
    const fade = ctx.createRadialGradient(115,0,105,115,0,700)
    fade.addColorStop(0, '#000')
    fade.addColorStop(.4,'rgba(0,0,0,.94)')
    fade.addColorStop(.78,'rgba(0,0,0,.32)')
    fade.addColorStop(1,'transparent')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(-w / unit, -h * 3 / unit, w * 2 / unit,h * 6 / unit)
    ctx.restore()
    target(0, 0, 1, elapsed)
    if (spot) {
      const p = 1 / (1 - spot.z / near)
      target((spot.x + spot.z * shear)*p, spot.z*depth*p, .7, elapsed)
    }
  }

  function schedule() {
    if (!frame && grid && visible && !document.hidden && !paused) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (!visible || document.hidden || paused) { last = 0; return }
    const delta = (now - last) / 1000
    if (delta >= (pointer !== null ? .014 : .028)) {
      last = now
      const dt = min(.055, delta)
      elapsed += dt
      for (const r of disturbances) {
        r.age += dt
        r.strength = 63 * (1 - r.age / 1.65) ** 2
      }
      while (disturbances[0]?.age >= 1.65) disturbances.shift()
      render()
    }
    schedule()
  }

  // Undo the perspective projection for a point on the undeformed sheet.
  function coordinate(event) {
    const rect = stage.getBoundingClientRect()
    const sy = (event.clientY - rect.top - cy) / unit
    const sx = (event.clientX - rect.left - cx) / unit
    const z = clamp(sy / max(.1, depth + sy / near), -415, 435)
    return {x:clamp(sx * (1 - z / near) - z*shear, -455, 605), z}
  }
  function disturb(point) {
    if (paused) return
    if (disturbances.length === 5) disturbances.shift()
    disturbances.push({...point, age:0, strength:63})
    schedule()
  }
  function press(point) {
    spot = {...point, force: 42}
    disturb(point)
    if (paused) render()
  }
  function release() {
    if (spot) disturb(spot)
    pointer = null
    spot = null
    if (paused) render()
  }
  function tap(point) {
    clearTimeout(wave)
    press(point)
    wave = setTimeout(() => { if (pointer === null) release() }, 290)
  }
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer !== null) return
    pointer = event.pointerId
    button.setPointerCapture(pointer)
    press(coordinate(event))
  })
  button.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return
    const point = coordinate(event)
    const lastWave = disturbances.at(-1)
    if (!lastWave || Math.hypot(lastWave.x - point.x, lastWave.z - point.z) > 65) disturb(point)
    spot = {...point, force: 64}
    if (paused) render()
  })
  for (const ending of ['lostpointercapture', 'pointerup', 'pointercancel']) {
    button.addEventListener(ending, e => { if (pointer === e.pointerId) release() })
  }
  button.addEventListener('click', event => {
    if (event.detail === 0) tap(keyboard)
  })
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return
    event.preventDefault()
    keyboard.x = clamp(keyboard.x + (event.key === 'ArrowLeft' ? -65 : event.key === 'ArrowRight' ? 65 : 0), -270, 375)
    keyboard.z = clamp(keyboard.z + (event.key === 'ArrowUp' ? -90 : event.key === 'ArrowDown' ? 90 : 0), -250, 260)
    tap(keyboard)
  })
  document.querySelector('.try-touch').addEventListener('click', () => tap({x:175, z:115}))
  new ResizeObserver(resize).observe(stage)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    last = 0
    schedule()
  }).observe(stage)
  document.addEventListener('settingschange', scheme)
  document.addEventListener('visibilitychange', schedule)
  resize()
  html.classList.add('has-field')
})()
