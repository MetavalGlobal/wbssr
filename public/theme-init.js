/* Sets the colour theme before the page paints, so there is no flash.
 * Automatically adapts to the visitor's local timezone (night vs day) or system preference.
 */
(function () {
  var t = null
  try { t = localStorage.getItem('wb-theme') } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    var now = new Date()
    var h = now.getHours() + now.getMinutes() / 60
    var isNight = h >= 18.5 || h < 6.5
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
    t = isNight || prefersDark ? 'dark' : 'light'
  }
  document.documentElement.setAttribute('data-theme', t)
  document.documentElement.style.colorScheme = t
})()
