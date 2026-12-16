/**
 * Server-Side Renderer and Converter for Editor.js Content
 * Converts Editor.js JSON block structures into pristine, accessible, SEO-rich semantic HTML.
 */

/**
 * Sanitizes HTML to prevent XSS while allowing safe formatting tags
 */
function sanitizeText(html) {
  if (!html) return ''
  // Allow bold, italic, code, underline, links, marks from Editor.js inline tools
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/gi, '')
    .replace(/javascript:[^"']*/gi, '')
}

/**
 * Renders individual Editor.js blocks to semantic HTML
 */
function renderEditorJsBlock(block) {
  if (!block || !block.type) return ''
  const { type, data } = block

  switch (type) {
    case 'header': {
      const level = Math.min(Math.max(Number(data.level || 2), 2), 4) // H2 to H4
      const text = sanitizeText(data.text)
      const cls =
        level === 2
          ? 't-h2 font-bold text-navy mt-10 mb-4'
          : level === 3
          ? 't-h3 font-semibold text-navy mt-8 mb-3'
          : 'text-xl font-semibold text-navy mt-6 mb-2'
      return `<h${level} class="${cls}">${text}</h${level}>`
    }

    case 'paragraph': {
      const text = sanitizeText(data.text)
      if (!text.trim()) return ''
      return `<p class="leading-relaxed text-ink-muted text-lg my-4">${text}</p>`
    }

    case 'list': {
      const tag = data.style === 'ordered' ? 'ol' : 'ul'
      const listCls = data.style === 'ordered' ? 'list-decimal' : 'list-disc'
      const items = (data.items || [])
        .map((item) => {
          const content = typeof item === 'string' ? item : item?.content || ''
          return `<li class="leading-relaxed text-ink-muted">${sanitizeText(content)}</li>`
        })
        .join('')
      return `<${tag} class="${listCls} pl-6 space-y-2 my-5 text-lg">${items}</${tag}>`
    }

    case 'quote': {
      const text = sanitizeText(data.text)
      const caption = sanitizeText(data.caption)
      return `
        <figure class="my-8 rounded-xl border-s-4 border-signal-700 bg-slate-50 p-6">
          <blockquote class="text-xl italic font-medium leading-relaxed text-navy">
            &ldquo;${text}&rdquo;
          </blockquote>
          ${caption ? `<figcaption class="mt-3 font-mono text-sm font-semibold text-signal-700">&mdash; ${caption}</figcaption>` : ''}
        </figure>
      `
    }

    case 'delimiter': {
      return `
        <div class="my-10 flex items-center justify-center gap-3 text-slate-300" aria-hidden="true">
          <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
          <span class="h-2 w-2 rounded-full bg-signal-700"></span>
          <span class="h-1.5 w-1.5 rounded-full bg-slate-300"></span>
        </div>
      `
    }

    case 'image': {
      const url = data.file?.url || data.url || ''
      if (!url) return ''
      const caption = sanitizeText(data.caption)
      const alt = caption || 'Illustration'
      const stretched = data.stretched ? 'w-full' : 'max-w-3xl mx-auto'
      return `
        <figure class="my-8 ${stretched}">
          <div class="overflow-hidden rounded-xl border border-line bg-navy-900 shadow-sm">
            <img src="${url}" alt="${alt}" class="w-full h-auto object-cover" loading="lazy" />
          </div>
          ${caption ? `<figcaption class="mt-2 text-center text-sm font-medium text-ink-muted">${caption}</figcaption>` : ''}
        </figure>
      `
    }

    case 'table': {
      const withHeadings = Boolean(data.withHeadings)
      const content = data.content || []
      if (!content.length) return ''

      let rowsHtml = ''
      content.forEach((row, rowIndex) => {
        const isHeader = withHeadings && rowIndex === 0
        const cellTag = isHeader ? 'th' : 'td'
        const cellCls = isHeader
          ? 'border-b border-line bg-slate-50 px-4 py-3 text-left font-mono text-xs font-semibold uppercase tracking-wider text-navy'
          : 'border-b border-line/60 px-4 py-3 text-sm text-ink-muted'

        const cells = row
          .map((cell) => `<${cellTag} class="${cellCls}">${sanitizeText(cell)}</${cellTag}>`)
          .join('')

        rowsHtml += `<tr>${cells}</tr>`
      })

      return `
        <div class="my-8 overflow-x-auto rounded-xl border border-line shadow-2xs">
          <table class="min-w-full divide-y divide-line bg-white">
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      `
    }

    case 'checklist': {
      const items = (data.items || [])
        .map((item) => {
          const checked = item.checked ? 'checked' : ''
          const text = sanitizeText(item.text)
          return `
            <li class="flex items-start gap-3 text-lg leading-relaxed text-ink-muted">
              <input type="checkbox" disabled ${checked} class="mt-1 h-4 w-4 rounded border-slate-300 text-signal-700" />
              <span>${text}</span>
            </li>
          `
        })
        .join('')
      return `<ul class="my-5 space-y-2.5">${items}</ul>`
    }

    case 'raw': {
      return `<div class="my-6">${data.html || ''}</div>`
    }

    default: {
      return ''
    }
  }
}

/**
 * Checks if a string is valid Editor.js JSON data
 */
function isEditorJsData(content) {
  if (!content || typeof content !== 'string') return false
  const trimmed = content.trim()
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return false
  try {
    const parsed = JSON.parse(trimmed)
    return Boolean(parsed && Array.isArray(parsed.blocks))
  } catch {
    return false
  }
}

/**
 * Converts Editor.js JSON or Markdown/Plain-Text to semantic HTML
 */
export function renderRichContent(content) {
  if (!content) return ''

  // 1. If Editor.js JSON structure
  if (isEditorJsData(content)) {
    try {
      const parsed = JSON.parse(content)
      return parsed.blocks.map(renderEditorJsBlock).filter(Boolean).join('\n')
    } catch (e) {
      console.error('[editorjs] Parsing error:', e)
    }
  }

  // 2. Legacy fallback: Markdown / Plain Text
  return content
    .split(/\n\s*\n/)
    .map((p) => {
      const trimmed = p.trim()
      if (trimmed.startsWith('###')) {
        return `<h3 class="t-h3 mt-8 mb-3 font-semibold text-navy">${sanitizeText(trimmed.replace(/^###\s*/, ''))}</h3>`
      } else if (trimmed.startsWith('##')) {
        return `<h2 class="t-h2 mt-10 mb-4 font-bold text-navy">${sanitizeText(trimmed.replace(/^##\s*/, ''))}</h2>`
      } else if (trimmed.startsWith('#')) {
        return `<h2 class="t-h2 mt-10 mb-4 font-bold text-navy">${sanitizeText(trimmed.replace(/^#\s*/, ''))}</h2>`
      } else if (trimmed.startsWith('>')) {
        return `<blockquote class="my-6 border-s-4 border-signal-700 bg-slate-50 p-4 text-xl italic text-navy">${sanitizeText(trimmed.replace(/^>\s*/, ''))}</blockquote>`
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        const items = trimmed
          .split('\n')
          .filter(Boolean)
          .map((li) => `<li class="leading-relaxed text-ink-muted">${sanitizeText(li.replace(/^[-*]\s*/, ''))}</li>`)
          .join('')
        return `<ul class="list-disc pl-6 space-y-2 my-5 text-lg">${items}</ul>`
      } else {
        return `<p class="leading-relaxed text-ink-muted text-lg my-4">${sanitizeText(trimmed)}</p>`
      }
    })
    .join('\n')
}

