// Three views of one illustrative gesture, from the fabric to a robot wrist.
(() => {
  'use strict'

  const canvas = document.getElementById('model')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const panel = document.querySelector('.diagram')
  const items = [...document.querySelectorAll('.steps details')]
  const caption = document.getElementById('figure-name')
  const number = panel.querySelector('.figure-no')
  const root = document.documentElement
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
  const {sin, cos, exp, PI, min, max, atan2, acos, hypot} = Math
  const tau = PI * 2
  let blue, dark, line, ink
  let scene = 0, frame = 0
  let scale, progress = 1

  function path(points, colour, width = 1) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let k = 1; k < points.length; k++) ctx.lineTo(...points[k])
    ctx.lineWidth = width
    ctx.strokeStyle = colour
    ctx.stroke()
  }

  function disc(x, y, radius, colour, width = 0, ratio = 1) {
    ctx.beginPath()
    ctx.ellipse(x, y, radius, radius * ratio, 0, 0, tau)
    if (width) {
      ctx.strokeStyle = colour
      ctx.lineWidth = width
      ctx.stroke()
    } else {
      ctx.fillStyle = colour
      ctx.fill()
    }
  }

  function softLight(x, y, size, colour) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size)
    glow.addColorStop(0, colour)
    glow.addColorStop(1, 'transparent')
    disc(x, y, size, glow)
  }

  function linear(start, end, palette) {
    const gradient = ctx.createLinearGradient(...start, ...end)
    palette.forEach((c, i) => gradient.addColorStop(i / (palette.length-1), c))
    return gradient
  }

  function register(x,y) {
    path([[x-6,y],[x+6,y]],line,1.4)
    path([[x,y-6],[x,y+6]],line,1.4)
  }

  // Orthographic projection of alternating warp and weft strands.
  function fabric(t) {
    const contact = min(1, t * 1.45)
    const force = (1 - cos(PI * contact)) / 2
    const tx = 11, ty = 9
    const map = (i,j) => {
      const depression = force * 38 * exp(-((i-tx)**2 + (j-ty)**2) / 14)
      return [300 + (i-j)*12.35, 207 + (i+j-19)*6.85 + depression]
    }
    ctx.save()
    ctx.translate(300, 283)
    ctx.scale(1,.44)
    softLight(0, 0, 241, dark ? '#000c' : '#1f397237')
    ctx.restore()
    const darkThread = dark ? '#2559e7' : '#244bd8'
    const brightThread = dark ? '#a3c6ff' : '#709aff'
    const light = dark ? '#d4e4ff' : '#ffe'
    function fibre(from,to,across) {
      const [x,y] = from
      const [u,v] = to
      const length = hypot(u-x, v-y)
      const dx = (v-y)/length * 4.2, dy = (x-u)/length * 4.2
      const material = across ? [darkThread,brightThread,'#bdd9ff',brightThread,darkThread] :
        ['#5470b9','#a7c4f9',light,'#bfd3fb','#6383cb']
      path([from,to],linear([x-dx,y-dy],[x+dx,y+dy],material),8.4)
    }
    // Lay parallel threads first, then alternate the thread on top at each crossing.
    ctx.lineCap = 'round'
    for (let i=0; i<20; i++) {
      for (let j=0; j<20; j++) {
        fibre(map(i,j-.53),map(i,j+.53),false)
      }
    }
    for (let j=0; j<20; j++) {
      for (let i=0; i<20; i++) {
        fibre(map(i-.52,j),map(i+.52,j),true)
        if ((i+j) % 2) fibre(map(i,j-.39),map(i,j+.39),false)
      }
    }
    const [x,y] = map(tx,ty)
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(1,.53)
    softLight(0,0,103,'#001c97a6')
    for (let n = 0; n<3; n++) {
      const radius = n*19 + 30 + t*14
      disc(0,0,radius,'#edffffb8',2.5)
    }
    ctx.restore()
    const cy = y - 44 - (1 - force) * 71
    const ball = ctx.createRadialGradient(x-21,cy-26,1,x,cy,54)
    ball.addColorStop(0,'#ccecff')
    ball.addColorStop(.28,'#62a3ff')
    ball.addColorStop(.6,'#215bff')
    ball.addColorStop(.88,'#0737bb')
    ball.addColorStop(1,'#88cdff')
    disc(x,cy,46,ball)
  }

  function heatmap(t) {
    const n = 20
    const gap = 16
    const x = 3 + t * 8
    const y = 14 - t * 5
    const left = 300 - gap * (n-1) / 2
    const top = 204 - gap * (n-1) / 2
    for (let j=0; j<n; j++) {
      for (let i=0; i<n; i++) {
        const dx = i-x
        const dy = j-y
        const strength = exp(-(dx*dx+dy*dy)/14)
        const noise = .04 * sin(i*11 + j*3)
        const lightness = dark ? 19 + 48 * strength : 92 - 46 * strength
        ctx.fillStyle = 'hsl(222 96% ' + (lightness + noise*60) + '%)'
        ctx.beginPath()
        ctx.roundRect(left+i*gap-7, top+j*gap-7, 14,14,3)
        ctx.fill()
      }
    }
    const sx = left+x*gap, sy = top+y*gap
    ctx.setLineDash([4,6])
    path([[95,sy],[505,sy]],blue,1.3)
    path([[sx,27],[sx,379]],blue,1.3)
    ctx.setLineDash([])
    disc(sx,sy,6,'#fff')
    disc(sx,sy,16,'#ffffffdd',1.7)
    disc(sx,sy,30,'#ffffff80',1.4)
  }

  // A planar two-link arm follows a short path. Link lengths remain fixed.
  function arm(t) {
    const base = [157, 306]
    const wrist = [349 + 92*t, 167 - 47*t]
    const a = 180, b = 192
    const dx = wrist[0]-base[0], dy = wrist[1]-base[1]
    const r = hypot(dx,dy)
    const shoulder = atan2(dy,dx) - acos((a*a + r*r - b*b)/(2*a*r))
    const elbow = [base[0]+cos(shoulder)*a, base[1]+sin(shoulder)*a]
    const metal = ['#8b9bb4','#dce8f8','#fdfefe','#c3d1e5','#8699b3']
    const joint = ['#141d36','#435673','#131b30']
    function link(from, to, diameter, palette = metal) {
      const x = to[0]-from[0], y = to[1]-from[1]
      const length = hypot(x,y)
      const nx = y/length*diameter/2, ny = -x/length*diameter/2
      const [px,py]=from
      path([from,to],linear([px-nx,py-ny],[px+nx,py+ny],palette),diameter)
    }
    function pivot([x,y],size) {
      disc(x,y,size+3,ink)
      disc(x,y,size,linear([x-size,y-size],[x+size,y+size],metal))
      disc(x,y,size*.72,'#152548')
      disc(x,y,size*.55,linear([x,y-size*.65],[x,y+size*.65],['#2564fc','#80afff','#1a48d6']))
      disc(x,y,size*.27,'#e3efff')
    }
    disc(158,361,116,dark?'#0005':'#bfcde270',0,.11)
    path([[48,362],[557,362]],line,2)
    ctx.lineCap = 'butt'
    link([157,362],[157,339],142,joint)
    link([157,340],[157,307],90)
    ctx.lineCap = 'round'
    link(base,elbow,52)
    link(elbow,wrist,44)
    pivot(base,43)
    pivot(elbow,37)
    pivot(wrist,29)
    const [x,y] = wrist
    ctx.lineCap = 'butt'
    link([x,y+28],[x,y+107],35)
    link([x,y+42],[x,y+87],47,['#1333ac','#3069e9','#77beff','#405efe','#063ab5'])
    for (let i=0;i<7;i++) path([[x-22,y+46+i*6],[x+22,y+46+i*6]],'#bbdfff',.9)
    link([x,y+98],[x,y+122],61,joint)
    for (const side of [-1,1]) {
      path([[x+side*22,y+122],[x+side*22,y+151],[x+side*10,y+151]],ink,10)
    }
    const ax = x + 43, ay = y + 62
    path([[ax,ay],[ax+57,ay-28],[ax+37,ay-35]],blue,3.4)
    path([[ax+57,ay-28],[ax+52,ay-7]],blue,3.4)
    ctx.setLineDash([4,6])
    path([[349,332],[441,285]],blue,1.6)
    ctx.setLineDash([])
    disc(x,y+165,6,blue)
  }

  function render() {
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.translate(canvas.width/2,canvas.height/2)
    ctx.scale(scale,scale)
    ctx.translate(-300,-200)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const x of [20,580]) {
      for (const y of [67,350]) register(x,y)
    }
    const drawings = [fabric, heatmap, arm]
    drawings[scene](progress)
  }

  function resize() {
    const dpr = min(devicePixelRatio || 1,2)
    canvas.width = Math.round(canvas.clientWidth*dpr)
    canvas.height = Math.round(canvas.clientHeight*dpr)
    scale = min(canvas.width/600,canvas.height/400)
    render()
  }
  function captionFor(index) {
    const item = items[index]
    number.textContent = 'FIG. 0' + (index+1)
    caption.textContent = root.lang === 'zh-Hant' ? item.dataset.figureZh : item.dataset.figure
  }
  function update() {
    dark = root.dataset.theme === 'dark'
    const style = getComputedStyle(root)
    blue = style.getPropertyValue('--blue')
    ink = style.getPropertyValue('--ink')
    line = style.getPropertyValue('--rule')
    captionFor(scene)
    if (root.dataset.motion === 'paused' || motionPreference.matches) {
      cancelAnimationFrame(frame)
      progress = 1
    }
    render()
  }
  function show(index) {
    scene = index
    captionFor(scene)
    cancelAnimationFrame(frame)
    if (root.dataset.motion === 'paused' || motionPreference.matches || document.hidden) {
      progress = 1
      render()
      return
    }
    const start = performance.now()
    canvas.animate([{opacity:.1, transform:'translateY(4px)'},{opacity:1, transform:'none'}],{duration:280,easing:'ease-out'})
    const animate = now => {
      const t = min(1, max(0,(now - start) / 1280))
      progress = (1 - cos(t*PI)) / 2
      render()
      if (t < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
  }

  items.forEach((item, i) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return
      for (const other of items) if (other !== item) other.open = false
      show(i)
    })
  })
  panel.querySelector('.next').addEventListener('click', () => {
    items[(scene+1)%items.length].open = true
  })

  root.classList.add('has-model')
  new ResizeObserver(resize).observe(canvas)
  document.addEventListener('settingschange', update)
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return
    show(scene)
    observer.disconnect()
  },{threshold:.35}).observe(panel)
  resize()
  update()
})()
