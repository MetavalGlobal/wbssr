/* W&B Instruments — progressive enhancement. The site works without JS; this adds behaviour. */
(function () {
  'use strict'
  var doc = document

  /* ---------- Theme (light / dark toggle; initial timezone theme set in theme-init.js) ---------- */
  var SUN = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/></svg>'
  var MOON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>'
  function theme() {
    var cur = doc.documentElement.getAttribute('data-theme')
    return cur === 'dark' ? 'dark' : 'light'
  }
  function paintToggles() {
    var dark = theme() === 'dark'
    doc.querySelectorAll('[data-theme-icon]').forEach(function (el) { el.innerHTML = dark ? SUN : MOON })
  }
  function setTheme(t) {
    var html = doc.documentElement
    html.classList.add('theme-anim')
    setTimeout(function () { html.classList.remove('theme-anim') }, 400)
    try { localStorage.setItem('wb-theme', t) } catch (e) {}
    html.setAttribute('data-theme', t)
    html.style.colorScheme = t
    paintToggles()
  }
  paintToggles()
  doc.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setTheme(theme() === 'dark' ? 'light' : 'dark')
    })
  })

  /* ---------- Mobile menu ---------- */
  var menu = doc.querySelector('[data-mobile-menu]')
  doc.querySelectorAll('[data-menu-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = menu.classList.toggle('hidden') === false
      btn.setAttribute('aria-expanded', String(open))
      doc.body.style.overflow = open ? 'hidden' : ''
    })
  })
  doc.querySelectorAll('[data-submenu-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panel = doc.getElementById(btn.getAttribute('aria-controls'))
      var open = btn.getAttribute('aria-expanded') === 'true'
      btn.setAttribute('aria-expanded', String(!open))
      if (panel) panel.hidden = open
      var chev = btn.querySelector('svg')
      if (chev) chev.style.transform = open ? '' : 'rotate(180deg)'
    })
  })

  /* ---------- Desktop mega nav (hover + click + keyboard) ---------- */
  var nav = doc.querySelector('[data-mega-nav]')
  if (nav) {
    var openTimer
    var closeAll = function () {
      nav.querySelectorAll('[data-mega-panel]').forEach(function (p) { p.classList.add('hidden') })
      nav.querySelectorAll('[data-mega-trigger]').forEach(function (t) { t.setAttribute('aria-expanded', 'false') })
    }
    var openItem = function (li) {
      closeAll()
      var trigger = li.querySelector('[data-mega-trigger]')
      var panel = li.querySelector('[data-mega-panel]')
      if (trigger && panel) { trigger.setAttribute('aria-expanded', 'true'); panel.classList.remove('hidden') }
    }
    nav.querySelectorAll('[data-nav-item]').forEach(function (li) {
      var trigger = li.querySelector('[data-mega-trigger]')
      if (!trigger) return
      li.addEventListener('mouseenter', function () { clearTimeout(openTimer); openTimer = setTimeout(function () { openItem(li) }, 110) })
      li.addEventListener('mouseleave', function () { clearTimeout(openTimer) })
      trigger.addEventListener('click', function () {
        var isOpen = trigger.getAttribute('aria-expanded') === 'true'
        if (isOpen) closeAll(); else openItem(li)
      })
    })
    nav.addEventListener('mouseleave', function () { clearTimeout(openTimer); openTimer = setTimeout(closeAll, 180) })
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll() })
    doc.addEventListener('click', function (e) { if (!nav.contains(e.target)) closeAll() })
  }

  /* ---------- Scroll reveal (.fx -> .fx-in) ---------- */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  var fx = doc.querySelectorAll('.fx')
  if (reduce || !('IntersectionObserver' in window)) {
    fx.forEach(function (el) { el.classList.add('fx-in') })
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('fx-in'); io.unobserve(en.target) }
      })
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
    fx.forEach(function (el, i) { el.style.setProperty('--fx-delay', (i % 4) * 70 + 'ms'); io.observe(el) })
    // Reveal the thermal fill bar when its card is in view
    doc.querySelectorAll('.thermal-fill').forEach(function (el) {
      var o = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { el.classList.add('fx-in'); o.disconnect() } }, { threshold: 0.3 })
      o.observe(el)
    })
  }

  /* ---------- Scroll progress bar & parallax variable ---------- */
  var bar = doc.querySelector('[data-scroll-progress]')
  if (!reduce) {
    var tick = function () {
      var h = doc.documentElement
      var max = h.scrollHeight - h.clientHeight
      var s = window.scrollY || h.scrollTop || 0
      if (bar) bar.style.setProperty('--progress', max > 0 ? (s / max).toFixed(4) : '0')
      h.style.setProperty('--scroll', String(Math.round(s)))
    }
    doc.addEventListener('scroll', tick, { passive: true })
    window.addEventListener('resize', tick)
    tick()
  }

  /* ---------- Hero pointer-parallax (subtle 3D tilt; static without JS or with reduced motion) ---------- */
  var tilt = doc.querySelector('[data-hero-tilt]')
  if (tilt && !reduce && window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
    var art = tilt.querySelector('span')
    if (art) {
      art.style.transition = 'transform 0.2s ease-out'
      tilt.addEventListener('pointermove', function (e) {
        var r = tilt.getBoundingClientRect()
        var px = (e.clientX - r.left) / r.width - 0.5
        var py = (e.clientY - r.top) / r.height - 0.5
        art.style.transform = 'rotateY(' + (px * 6).toFixed(2) + 'deg) rotateX(' + (-py * 6).toFixed(2) + 'deg)'
      })
      tilt.addEventListener('pointerleave', function () { art.style.transform = '' })
    }
  }

  /* ---------- Close <details> selectors on outside click / Escape ---------- */
  doc.addEventListener('click', function (e) {
    doc.querySelectorAll('details[data-select][open]').forEach(function (d) {
      if (!d.contains(e.target)) d.removeAttribute('open')
    })
  })
  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') doc.querySelectorAll('details[data-select][open]').forEach(function (d) { d.removeAttribute('open') })
  })

  /* ---------- Forms: sending state, CV filename, error-summary focus ---------- */
  doc.querySelectorAll('[data-enquiry-form], [data-careers-form]').forEach(function (form) {
    form.addEventListener('submit', function () {
      var btn = form.querySelector('button[type="submit"]')
      if (btn) { btn.disabled = true; btn.textContent = btn.getAttribute('data-sending') || 'Sending…' }
    })
  })
  var cvInput = doc.getElementById('c-cv')
  if (cvInput) {
    cvInput.addEventListener('change', function () {
      var label = doc.querySelector('[data-cv-name]')
      if (label && cvInput.files && cvInput.files[0]) label.textContent = cvInput.files[0].name
    })
  }
  var summary = doc.querySelector('[data-error-summary]')
  if (summary) summary.focus()

  /* ---------- 3D Hero Viewer lazy loader (idle/interaction deferred, CSP-compliant) ---------- */
  var heroViewer = doc.querySelector('[data-hero-viewer]')
  if (heroViewer && window.innerWidth >= 768 && !reduce) {
    var heroSrc = heroViewer.getAttribute('data-hero-src')
    var heroLoaded = false
    var loadHero = function () {
      if (heroLoaded || !heroSrc) return
      heroLoaded = true
      var heroScript = doc.createElement('script')
      heroScript.src = heroSrc
      heroScript.defer = true
      doc.body.appendChild(heroScript)
    }
    heroViewer.addEventListener('pointerenter', loadHero, { once: true })
    if ('requestIdleCallback' in window) {
      requestIdleCallback(loadHero, { timeout: 900 })
    } else {
      setTimeout(loadHero, 300)
    }
  }

  /* ---------- Careers apply role pre-fill (CSP-compliant) ---------- */
  doc.querySelectorAll('[data-apply-role]').forEach(function (link) {
    link.addEventListener('click', function () {
      var role = link.getAttribute('data-apply-role') || ''
      var area = link.getAttribute('data-apply-area') || ''
      var areaEl = doc.getElementById('c-area')
      if (areaEl && area) areaEl.value = area
      var roleInput = doc.querySelector('input[name="role"]')
      if (roleInput) roleInput.value = role
      var badge = doc.getElementById('applied-role-badge')
      if (badge) {
        badge.textContent = role
        if (badge.parentElement && badge.parentElement.parentElement) {
          badge.parentElement.parentElement.classList.remove('hidden')
        }
      }
    })
  })
  doc.querySelectorAll('[data-clear-role]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var roleInput = doc.querySelector('input[name="role"]')
      if (roleInput) roleInput.value = ''
      if (btn.parentElement) btn.parentElement.classList.add('hidden')
    })
  })

  /* ---------- Focus main on hash navigation ---------- */
  if (location.hash) {
    var t = doc.getElementById(decodeURIComponent(location.hash.slice(1)))
    if (t) requestAnimationFrame(function () { t.scrollIntoView({ block: 'start' }) })
  }

  /* ---------- Side vertical hanging stars & jhadiya (hide on scroll) ---------- */
  var sideDecor = doc.querySelector('[data-side-decor]')
  if (sideDecor) {
    var syncSideDecor = function () {
      var s = window.scrollY || doc.documentElement.scrollTop || 0
      sideDecor.classList.toggle('is-scrolled', s > 40)
    }
    doc.addEventListener('scroll', syncSideDecor, { passive: true })
    syncSideDecor()
  }

  /* ---------- Real-time interactive pointer shimmer on buttons ---------- */
  if (!reduce && window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
    doc.querySelectorAll('.btn-primary, .btn-navy, .btn-crimson').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect()
        btn.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px')
        btn.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px')
      })
    })
  }

  /* ---------- ISO 9001:2015 Certificate Modal Viewer (click-to-open + download) ---------- */
  var isoModal = doc.querySelector('[data-iso-modal]')
  if (isoModal) {
    var isoFrame = isoModal.querySelector('[data-iso-frame]')
    var isoClose = isoModal.querySelector('[data-iso-close]')
    var lastTrigger = null

    function openIsoModal(trigger) {
      lastTrigger = trigger || null
      if (isoFrame && !isoFrame.getAttribute('src')) {
        var src = isoFrame.getAttribute('data-src')
        if (src) isoFrame.setAttribute('src', src)
      }
      isoModal.classList.remove('hidden')
      isoModal.classList.add('flex')
      isoModal.setAttribute('aria-hidden', 'false')
      doc.body.style.overflow = 'hidden'
      if (isoClose) isoClose.focus()
    }

    function closeIsoModal() {
      isoModal.classList.add('hidden')
      isoModal.classList.remove('flex')
      isoModal.setAttribute('aria-hidden', 'true')
      doc.body.style.overflow = ''
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus()
    }

    doc.querySelectorAll('[data-open-iso-cert]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault()
        openIsoModal(el)
      })
    })
    if (isoClose) isoClose.addEventListener('click', closeIsoModal)
    isoModal.addEventListener('click', function (e) {
      if (e.target === isoModal) closeIsoModal()
    })
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isoModal.getAttribute('aria-hidden') === 'false') closeIsoModal()
    })
  }

  /* ---------- Content copy & scraping deterrence (preserves form inputs) ---------- */
  function isEditableTarget(el) {
    if (!el || !el.tagName) return false
    var tag = el.tagName.toUpperCase()
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
  }

  doc.addEventListener('copy', function (e) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
    if (e.clipboardData) {
      e.clipboardData.setData('text/plain', 'Content protected by W & B Instruments Pty Ltd.')
    }
  })

  doc.addEventListener('cut', function (e) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
  })

  doc.addEventListener('contextmenu', function (e) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
  })

  doc.addEventListener('selectstart', function (e) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
  })

  doc.addEventListener('dragstart', function (e) {
    if (isEditableTarget(e.target)) return
    e.preventDefault()
  })

  doc.addEventListener('keydown', function (e) {
    if (isEditableTarget(e.target)) return
    var key = (e.key || '').toLowerCase()
    var mod = e.ctrlKey || e.metaKey
    // Block copy/cut/select-all/save/view-source/print shortcuts
    if (mod && (key === 'c' || key === 'x' || key === 'a' || key === 'u' || key === 's' || key === 'p')) {
      e.preventDefault()
      return
    }
    // Block common DevTools shortcuts (F12, Ctrl/Cmd+Shift+I/J/C)
    if (e.key === 'F12' || (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c'))) {
      e.preventDefault()
    }
  })
})()
