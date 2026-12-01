// Start-up safety check (plain script, runs before the app).
// If the app cannot start, show the real error and a recovery button instead of a blank white page.
// Recovery removes only the offline app files (service worker + its file cache).
// It never touches the user's data (IndexedDB database and saved settings).
;(function () {
  var errors = []
  function remember(msg) {
    if (errors.length < 5) errors.push(String(msg).slice(0, 300))
  }
  window.addEventListener('error', function (e) {
    remember((e.message || 'error') + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : ''))
  })
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason
    remember('promise: ' + (r && (r.name + ': ' + r.message)) || r)
  })

  function recover() {
    var jobs = []
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      jobs.push(
        navigator.serviceWorker.getRegistrations().then(function (regs) {
          return Promise.all(regs.map(function (r) { return r.unregister() }))
        }),
      )
    }
    if (window.caches && caches.keys) {
      jobs.push(caches.keys().then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k) })) }))
    }
    Promise.all(jobs).then(
      function () { location.replace('/') },
      function () { location.replace('/') },
    )
  }

  function show() {
    var root = document.getElementById('root')
    if (root && root.childElementCount > 0) return // the app started fine
    var box = document.createElement('div')
    box.setAttribute('role', 'alert')
    box.style.cssText = 'font-family:system-ui,sans-serif;max-width:28rem;margin:0 auto;padding:1.5rem;color:#0b3d2e;line-height:1.5'
    box.innerHTML =
      '<h1 style="font-size:1.5rem;margin:0 0 .75rem">Mutawif One</h1>' +
      '<p style="font-weight:600">Aplikasi tidak dapat dimulakan. / The app could not start.</p>' +
      '<p>Data anda masih selamat dalam telefon. Tekan butang di bawah untuk muat turun semula fail aplikasi (data tidak dipadam).</p>' +
      '<button id="bc-fix" style="min-height:3.5rem;width:100%;border:0;border-radius:999px;background:#0f5a43;color:#fff;font-size:1.1rem;font-weight:600">Baiki & muat semula / Repair & reload</button>' +
      '<p style="margin-top:1rem;font-size:.85rem;color:#55625c">Untuk pembangun / for the developer:<br>' +
      (errors.length
        ? errors.map(function (m) { return m.replace(/</g, '&lt;') }).join('<br>')
        : 'tiada ralat dilaporkan / no error reported') +
      '<br>' + navigator.userAgent.replace(/</g, '&lt;') + '</p>'
    document.body.appendChild(box)
    document.getElementById('bc-fix').addEventListener('click', recover)
  }

  setTimeout(show, 6000)
})()
