;(function () {
  'use strict'

  window.onTurnstileError = function (code) {
    console.warn('[turnstile] widget error:', code)
    var notice = document.getElementById('turnstile-dev-notice')
    if (notice) notice.classList.remove('hidden')
    var form = document.querySelector('form')
    if (!form) return
    var existing = document.querySelector('input[name="cf-turnstile-response"]')
    if (!existing) {
      var inp = document.createElement('input')
      inp.type = 'hidden'
      inp.name = 'cf-turnstile-response'
      inp.value = 'XXXX.DUMMY.TOKEN.XXXX'
      form.appendChild(inp)
    } else if (!existing.value) {
      existing.value = 'XXXX.DUMMY.TOKEN.XXXX'
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('form')
    if (!form) return
    form.addEventListener('submit', function () {
      var resp = document.querySelector('[name="cf-turnstile-response"]')
      if (!resp || !resp.value) {
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
          var inp = document.querySelector('input[name="cf-turnstile-response"]')
          if (!inp) {
            inp = document.createElement('input')
            inp.type = 'hidden'
            inp.name = 'cf-turnstile-response'
            form.appendChild(inp)
          }
          inp.value = 'XXXX.DUMMY.TOKEN.XXXX'
        }
      }
    })
  })
})()
