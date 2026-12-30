(() => {
  'use strict'

  const html = document.documentElement
  const $ = selector => document.querySelector(selector)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const language = $('.language')
  const theme = $('.theme')
  const menu = $('.mobile-toggle')
  const nav = $('nav')
  const header = $('.site-head')
  const pause = $('.pause')
  const title = document.title
  const navLinks = [...nav.querySelectorAll('a')]
  const sections = navLinks.map(link => $(link.hash))
  function read(key) {
    try { return localStorage.getItem('ping-' + key) } catch { return null }
  }
  function save(key, value) {
    try { localStorage.setItem('ping-' + key, value) } catch {}
  }

  let chinese = read('lang') === 'zh-Hant'
  let paused = reduced.matches || read('motion') === 'pause'
  const choose = (en, zh) => chinese ? zh : en
  const isDark = () => html.dataset.theme === 'dark'

  function label(button, text, icon) {
    button.title = text
    button.setAttribute('aria-label', text)
    if (icon) button.querySelector('use').setAttribute('href', '#' + icon)
  }
  function refreshControls() {
    label(language, choose('切換至繁體中文', 'Switch to English'))
    label(theme, isDark() ? choose('Use light theme', '切換至淺色模式') : choose('Use dark theme', '切換至深色模式'), isDark() ? 'sun' : 'moon')
    label(pause, paused ? choose('Play animation', '播放動畫') : choose('Pause animation', '暫停動畫'), paused ? 'play' : 'pause')
    const open = nav.classList.contains('open')
    label(menu, open ? choose('Close menu', '關閉選單') : choose('Open menu', '開啟選單'), open ? 'close' : 'menu')
    $('meta[name="theme-color"]').content = isDark() ? '#0b0e16' : '#f8f9fc'
    html.dataset.motion = paused ? 'paused' : 'playing'
    document.dispatchEvent(new Event('settingschange'))
  }

  const translations = []
  for (const [key, attr] of [['zh', 'textContent'], ['labelZh', 'ariaLabel'], ['altZh', 'alt']]) {
    const selector = key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
    for (const el of document.querySelectorAll('[data-' + selector + ']')) {
      const original = attr === 'ariaLabel' ? el.getAttribute('aria-label') : el[attr]
      translations.push(() => {
        const value = choose(original, el.dataset[key])
        if (attr === 'ariaLabel') el.setAttribute('aria-label', value)
        else el[attr] = value
      })
    }
  }
  function translate() {
    html.lang = chinese ? 'zh-Hant' : 'en'
    document.title = choose(title, 'Lam Chun Ping — 機械人學與觸覺感測')
    translations.forEach(update => update())
    refreshControls()
  }
  function change(update) {
    if (document.startViewTransition && !reduced.matches && !document.hidden) {
      document.startViewTransition(update)
    } else update()
  }
  language.addEventListener('click', () => change(() => {
    chinese = !chinese
    translate()
    save('lang', html.lang)
    updatePosition()
  }))
  theme.addEventListener('click', () => change(() => {
    html.dataset.theme = isDark() ? 'light' : 'dark'
    save('theme', html.dataset.theme)
    refreshControls()
  }))
  pause.addEventListener('click', () => {
    paused = !paused
    save('motion', paused ? 'pause' : 'play')
    refreshControls()
  })
  reduced.addEventListener('change', () => {
    paused = reduced.matches || read('motion') === 'pause'
    refreshControls()
  })

  function setMenu(open) {
    nav.classList.toggle('open', open)
    menu.setAttribute('aria-expanded', String(open))
    refreshControls()
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open')
    setMenu(open)
    if (open) navLinks[0].focus({preventScroll:true})
  })
  document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !menu.contains(event.target)) setMenu(false)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false)
      menu.focus()
    }
  })
  header.addEventListener('focusout', event => {
    if (nav.classList.contains('open') && event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false)
  })
  matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false))

  function updatePosition() {
    header.classList.toggle('scrolled', scrollY > 5)
    const line = Math.min(innerHeight * .38, header.offsetHeight + 205)
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 3
    let current = 0
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= line || atEnd) current = i
    })
    navLinks.forEach((link, i) => {
      if (current === i) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }
  let updating = false
  function queuePosition() {
    if (!updating) requestAnimationFrame(() => {
      updatePosition()
      updating = false
    })
    updating = true
  }
  addEventListener('scroll', queuePosition, {passive: true})
  addEventListener('resize', queuePosition)
  addEventListener('pageshow', queuePosition)

  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('in-view')
        reveal.unobserve(entry.target)
      }
    }, {threshold: .09})
    document.querySelectorAll('[data-reveal]').forEach(node => reveal.observe(node))
  }

  const hongKong = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Hong_Kong', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'})
  function updateClock() {
    const now = new Date()
    $('.clock').dateTime = now.toISOString()
    $('.clock').textContent = hongKong.format(now) + ' HKT'
    $('#year').textContent = new Intl.DateTimeFormat('en', {timeZone:'Asia/Hong_Kong', year:'numeric'}).format(now)
  }
  let timer
  function clock() {
    clearInterval(timer)
    if (document.hidden) return
    updateClock()
    timer = setInterval(updateClock, 1000)
  }
  document.addEventListener('visibilitychange', clock)
  clock()
  translate()
  html.classList.add('enhanced')
  updatePosition()
})()
