/** Obfuscate sensitive strings (e.g. email) into HTML decimal entities to prevent scraper harvesting. */
export function obfuscate(str) {
  if (!str) return ''
  return String(str).split('').map((c) => `&#${c.charCodeAt(0)};`).join('')
}

export function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** Renders legal copy: escapes HTML, then turns [[TBC: ...]] markers, markdown links, and external links into safe HTML. */
export function rich(text) {
  if (!text) return ''
  return escapeHtml(text)
    .replace(/\[\[TBC:\s*([^\]]+)\]\]/g, '<span class="tbc">$1</span>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="link">$1</a>')
    .replace(/\[([^\]]+)\]\((mailto:[^\s)]+|tel:[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2" class="link">$1</a>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="link">$1</a>')
}

/** Format an ISO date (YYYY-MM-DD) for display using the locale's conventions. */
export function formatDate(iso, intl = 'en-AU') {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(intl, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso + 'T00:00:00'))
  } catch {
    return iso
  }
}
