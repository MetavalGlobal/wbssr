/**
 * W&B Instruments - Admin Dashboard Interactive Script
 * Includes Editor.js rich block editor integration for News & Blog posts
 */

;(function () {
  'use strict'

  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''

  // Toast notification helper
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container')
    if (!container) return

    const toast = document.createElement('div')
    toast.className = `flex items-center gap-2 rounded-lg px-4 py-3 text-sm font-medium shadow-lg transition-all duration-300 transform translate-y-2 opacity-0 ${
      type === 'success' ? 'bg-navy text-white border-l-4 border-signal' : 'bg-red-700 text-white border-l-4 border-red-300'
    }`
    toast.innerHTML = `
      <svg class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        ${type === 'success'
          ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>'
          : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>'}
      </svg>
      <span>${message}</span>
    `
    container.appendChild(toast)

    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-2', 'opacity-0')
    })

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2')
      setTimeout(() => toast.remove(), 300)
    }, 3500)
  }

  // Modal helpers
  function openModal(id) {
    const el = document.getElementById(id)
    if (el) {
      el.classList.remove('hidden')
      document.body.classList.add('overflow-hidden')
    }
  }

  function closeModal(id) {
    const el = document.getElementById(id)
    if (el) {
      el.classList.add('hidden')
      document.body.classList.remove('overflow-hidden')
    }
  }

  // Auto-slugify utility
  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
  }

  // Close modals on escape key or backdrop click
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.admin-modal:not(.hidden)').forEach((m) => closeModal(m.id))
    }
  })

  document.addEventListener('click', (e) => {
    if (e.target.matches('.modal-backdrop')) {
      const modal = e.target.closest('.admin-modal')
      if (modal) closeModal(modal.id)
    }
  })

  // Wire close buttons
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-close-modal')
      closeModal(targetId)
    })
  })

  // Helper to get Editor.js Tools definition
  function getEditorTools() {
    const tools = {}

    if (window.Header) {
      tools.header = {
        class: window.Header,
        inlineToolbar: ['marker', 'link'],
        config: {
          placeholder: 'Enter a heading...',
          levels: [2, 3, 4],
          defaultLevel: 2,
        },
      }
    }

    if (window.EditorjsList) {
      tools.list = {
        class: window.EditorjsList,
        inlineToolbar: true,
        config: {
          defaultStyle: 'unordered',
        },
      }
    }

    if (window.Quote) {
      tools.quote = {
        class: window.Quote,
        inlineToolbar: true,
        config: {
          quotePlaceholder: 'Enter key quote or statement...',
          captionPlaceholder: 'Author / Citation / Reference',
        },
      }
    }

    if (window.Delimiter) {
      tools.delimiter = window.Delimiter
    }

    if (window.Table) {
      tools.table = {
        class: window.Table,
        inlineToolbar: true,
        config: {
          rows: 2,
          cols: 3,
        },
      }
    }

    if (window.Checklist) {
      tools.checklist = {
        class: window.Checklist,
        inlineToolbar: true,
      }
    }

    if (window.Marker) {
      tools.marker = window.Marker
    }

    if (window.ImageTool) {
      tools.image = {
        class: window.ImageTool,
        config: {
          endpoints: {
            byFile: '/admin/api/upload-image',
            byUrl: '/admin/api/upload-image',
          },
          headers: {
            'X-CSRF-Token': csrfToken,
          },
          field: 'image',
          types: 'image/*',
          captionPlaceholder: 'Image description / caption for SEO alt text',
        },
      }
    }

    if (window.RawTool) {
      tools.raw = window.RawTool
    }

    return tools
  }

  // Convert Editor.js blocks back into human-readable text / markdown
  function editorBlocksToText(blocks) {
    if (!Array.isArray(blocks) || blocks.length === 0) return ''
    return blocks
      .map((b) => {
        if (!b) return ''
        switch (b.type) {
          case 'header': {
            const level = b.data?.level || 2
            const prefix = '#'.repeat(level)
            return `${prefix} ${b.data?.text || ''}`
          }
          case 'paragraph':
            return b.data?.text || ''
          case 'quote': {
            const text = b.data?.text || ''
            const caption = b.data?.caption ? `\n> — ${b.data.caption}` : ''
            return `> ${text}${caption}`
          }
          case 'list': {
            const items = b.data?.items || []
            const isOrdered = b.data?.style === 'ordered'
            return items
              .map((it, idx) => (isOrdered ? `${idx + 1}. ${typeof it === 'string' ? it : it?.content || ''}` : `- ${typeof it === 'string' ? it : it?.content || ''}`))
              .join('\n')
          }
          case 'table': {
            const content = b.data?.content || []
            if (!content.length) return ''
            return content.map((row) => `| ${row.join(' | ')} |`).join('\n')
          }
          case 'delimiter':
            return '---'
          case 'image': {
            const url = b.data?.file?.url || b.data?.url || ''
            const caption = b.data?.caption || 'image'
            return `![${caption}](${url})`
          }
          case 'raw':
            return b.data?.html || ''
          default:
            return b.data?.text || ''
        }
      })
      .filter((s) => s && s.trim())
      .join('\n\n')
  }

  // Check if editor blocks are entirely empty
  function isBlocksEmpty(data) {
    if (!data || !data.blocks || !data.blocks.length) return true
    return data.blocks.every((b) => {
      if (b.type === 'paragraph' || b.type === 'header' || b.type === 'quote') {
        return !b.data?.text || !b.data.text.trim()
      }
      if (b.type === 'list') {
        return !b.data?.items || b.data.items.length === 0
      }
      if (b.type === 'image') {
        return !b.data?.file?.url && !b.data?.url
      }
      if (b.type === 'raw') {
        return !b.data?.html || !b.data.html.trim()
      }
      return false
    })
  }

  // Parse raw content (JSON or Markdown/Text) into Editor.js data blocks
  function parseContentToEditorData(rawContent) {
    // Crucial: Always ensure at least ONE paragraph block so cursor appears and redactor is interactive
    if (!rawContent || !rawContent.trim()) {
      return {
        time: Date.now(),
        blocks: [{ type: 'paragraph', data: { text: '' } }],
      }
    }
    const trimmed = rawContent.trim()
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed.blocks)) {
          if (parsed.blocks.length === 0) {
            parsed.blocks = [{ type: 'paragraph', data: { text: '' } }]
          }
          return parsed
        }
      } catch {
        // Fallback
      }
    }

    // Convert legacy text or markdown into Editor.js blocks
    const blocks = []
    const paragraphs = trimmed.split(/\n\s*\n/)

    paragraphs.forEach((p) => {
      const t = p.trim()
      if (!t) return

      if (t.startsWith('###')) {
        blocks.push({
          type: 'header',
          data: { text: t.replace(/^###\s*/, ''), level: 3 },
        })
      } else if (t.startsWith('##')) {
        blocks.push({
          type: 'header',
          data: { text: t.replace(/^##\s*/, ''), level: 2 },
        })
      } else if (t.startsWith('#')) {
        blocks.push({
          type: 'header',
          data: { text: t.replace(/^#\s*/, ''), level: 2 },
        })
      } else if (t.startsWith('>')) {
        blocks.push({
          type: 'quote',
          data: { text: t.replace(/^>\s*/, ''), caption: '' },
        })
      } else if (t.startsWith('- ') || t.startsWith('* ')) {
        const items = t
          .split('\n')
          .map((l) => l.replace(/^[-*]\s*/, '').trim())
          .filter(Boolean)
        blocks.push({
          type: 'list',
          data: { style: 'unordered', items },
        })
      } else if (t === '---' || t === '***') {
        blocks.push({
          type: 'delimiter',
          data: {},
        })
      } else {
        blocks.push({
          type: 'paragraph',
          data: { text: t },
        })
      }
    })

    if (blocks.length === 0) {
      blocks.push({ type: 'paragraph', data: { text: '' } })
    }

    return { time: Date.now(), blocks }
  }

  /**
   * Editor instances state
   */
  let newsEditorInstance = null
  let blogEditorInstance = null
  let newsEditorMode = 'visual'
  let blogEditorMode = 'visual'

  function updateTabButtons(target, activeMode) {
    document.querySelectorAll(`.editor-tab-btn[data-target="${target}"]`).forEach((btn) => {
      const mode = btn.getAttribute('data-mode')
      if (mode === activeMode) {
        btn.classList.add('active', 'bg-white', 'text-navy', 'shadow-xs')
        btn.classList.remove('text-slate-500')
      } else {
        btn.classList.remove('active', 'bg-white', 'text-navy', 'shadow-xs')
        btn.classList.add('text-slate-500')
      }
    })
  }

  // Wire Tab Switching for News & Blog Editors
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.editor-tab-btn')
    if (!btn) return
    const target = btn.getAttribute('data-target')
    const mode = btn.getAttribute('data-mode')

    if (target === 'news') {
      if (mode === newsEditorMode) return
      if (mode === 'text') {
        // Visual -> Text
        let blocks = []
        if (newsEditorInstance) {
          try {
            if (newsEditorInstance.isReady) await newsEditorInstance.isReady
            if (typeof newsEditorInstance.save === 'function') {
              const saved = await newsEditorInstance.save()
              blocks = saved.blocks || []
            }
          } catch (err) {
            console.warn('News save err:', err)
          }
        }
        // DOM fallback if blocks empty
        if (!blocks.length) {
          const editables = document.querySelectorAll('#news-editorjs [contenteditable="true"]')
          const texts = Array.from(editables).map(e => e.innerText.trim()).filter(Boolean)
          if (texts.length) blocks = texts.map(t => ({ type: 'paragraph', data: { text: t } }))
        }
        const text = editorBlocksToText(blocks)
        const textarea = document.getElementById('news-textarea')
        if (textarea) textarea.value = text
        document.getElementById('news-editorjs-wrapper')?.classList.add('hidden')
        document.getElementById('news-text-wrapper')?.classList.remove('hidden')
        newsEditorMode = 'text'
        updateTabButtons('news', 'text')
        setTimeout(() => {
          const t = document.getElementById('news-textarea')
          if (t) {
            t.focus()
            t.setSelectionRange(t.value.length, t.value.length)
          }
        }, 50)
      } else {
        // Text -> Visual
        const text = document.getElementById('news-textarea')?.value || ''
        document.getElementById('news-text-wrapper')?.classList.add('hidden')
        document.getElementById('news-editorjs-wrapper')?.classList.remove('hidden')
        newsEditorMode = 'visual'
        updateTabButtons('news', 'visual')
        await initOrUpdateNewsEditor(text)
        setTimeout(() => {
          const p = document.querySelector('#news-editorjs [contenteditable="true"]')
          if (p) p.focus()
        }, 80)
      }
    } else if (target === 'blog') {
      if (mode === blogEditorMode) return
      if (mode === 'text') {
        // Visual -> Text
        let blocks = []
        if (blogEditorInstance) {
          try {
            if (blogEditorInstance.isReady) await blogEditorInstance.isReady
            if (typeof blogEditorInstance.save === 'function') {
              const saved = await blogEditorInstance.save()
              blocks = saved.blocks || []
            }
          } catch (err) {
            console.warn('Blog save err:', err)
          }
        }
        // DOM fallback if blocks empty
        if (!blocks.length) {
          const editables = document.querySelectorAll('#blog-editorjs [contenteditable="true"]')
          const texts = Array.from(editables).map(e => e.innerText.trim()).filter(Boolean)
          if (texts.length) blocks = texts.map(t => ({ type: 'paragraph', data: { text: t } }))
        }
        const text = editorBlocksToText(blocks)
        const textarea = document.getElementById('blog-textarea')
        if (textarea) textarea.value = text
        document.getElementById('blog-editorjs-wrapper')?.classList.add('hidden')
        document.getElementById('blog-text-wrapper')?.classList.remove('hidden')
        blogEditorMode = 'text'
        updateTabButtons('blog', 'text')
        setTimeout(() => {
          const t = document.getElementById('blog-textarea')
          if (t) {
            t.focus()
            t.setSelectionRange(t.value.length, t.value.length)
          }
        }, 50)
      } else {
        // Text -> Visual
        const text = document.getElementById('blog-textarea')?.value || ''
        document.getElementById('blog-text-wrapper')?.classList.add('hidden')
        document.getElementById('blog-editorjs-wrapper')?.classList.remove('hidden')
        blogEditorMode = 'visual'
        updateTabButtons('blog', 'visual')
        await initOrUpdateBlogEditor(text)
        setTimeout(() => {
          const p = document.querySelector('#blog-editorjs [contenteditable="true"]')
          if (p) p.focus()
        }, 80)
      }
    }
  })

  // Clean container focus delegation for Editor.js
  function setupEditorContainerFocus(holderId, getEditorInstance) {
    const holder = document.getElementById(holderId)
    if (!holder || holder._focusBound) return
    holder._focusBound = true

    holder.addEventListener('click', (e) => {
      // Do not intercept interactive elements or clicks directly inside contenteditable
      if (
        e.target.closest('[contenteditable="true"]') ||
        e.target.closest('button') ||
        e.target.closest('input') ||
        e.target.closest('textarea') ||
        e.target.closest('.ce-toolbar') ||
        e.target.closest('.ce-inline-toolbar') ||
        e.target.closest('.cdx-settings-button') ||
        e.target.closest('.ce-popover') ||
        e.target.closest('.ce-block__settings')
      ) {
        return
      }

      // User clicked on empty white space of the container
      const inst = getEditorInstance ? getEditorInstance() : null
      if (inst && typeof inst.caret?.setToLastBlock === 'function') {
        try {
          inst.caret.setToLastBlock('end')
          return
        } catch {}
      }

      const editables = holder.querySelectorAll('[contenteditable="true"]')
      if (editables.length > 0) {
        const target = editables[editables.length - 1]
        target.focus()
        try {
          const sel = window.getSelection()
          const range = document.createRange()
          range.selectNodeContents(target)
          range.collapse(false)
          sel.removeAllRanges()
          sel.addRange(range)
        } catch {}
      }
    })
  }

  async function initOrUpdateNewsEditor(rawContent = '') {
    const data = parseContentToEditorData(rawContent)
    const holder = document.getElementById('news-editorjs')
    if (!holder || !window.EditorJS) return

    if (newsEditorInstance && typeof newsEditorInstance.destroy === 'function') {
      try {
        await newsEditorInstance.destroy()
      } catch (e) {
        console.warn('Destroy error:', e)
      }
      holder.innerHTML = ''
    }

    newsEditorMode = 'visual'
    updateTabButtons('news', 'visual')
    document.getElementById('news-editorjs-wrapper')?.classList.remove('hidden')
    document.getElementById('news-text-wrapper')?.classList.add('hidden')

    newsEditorInstance = new window.EditorJS({
      holder: 'news-editorjs',
      tools: getEditorTools(),
      data: data,
      placeholder: 'Write your news article... Press "/" or "+" to insert Headings, Quotes, Lists, Tables or Images',
      minHeight: 220,
      autofocus: false,
    })
    window._newsEditorInstance = newsEditorInstance

    setupEditorContainerFocus('news-editorjs', () => newsEditorInstance)
  }

  async function initOrUpdateBlogEditor(rawContent = '') {
    const data = parseContentToEditorData(rawContent)
    const holder = document.getElementById('blog-editorjs')
    if (!holder || !window.EditorJS) return

    if (blogEditorInstance && typeof blogEditorInstance.destroy === 'function') {
      try {
        await blogEditorInstance.destroy()
      } catch (e) {
        console.warn('Destroy error:', e)
      }
      holder.innerHTML = ''
    }

    blogEditorMode = 'visual'
    updateTabButtons('blog', 'visual')
    document.getElementById('blog-editorjs-wrapper')?.classList.remove('hidden')
    document.getElementById('blog-text-wrapper')?.classList.add('hidden')

    blogEditorInstance = new window.EditorJS({
      holder: 'blog-editorjs',
      tools: getEditorTools(),
      data: data,
      placeholder: 'Write technical blog article... Press "/" or "+" to insert Headings (H2-H4), Quotes, Lists, Tables or Images',
      minHeight: 220,
      autofocus: false,
    })

    setupEditorContainerFocus('blog-editorjs', () => blogEditorInstance)
  }

  /**
   * NEWS & EVENTS
   */
  const newsForm = document.getElementById('news-form')
  const btnAddNews = document.getElementById('btn-add-news')

  if (btnAddNews) {
    btnAddNews.addEventListener('click', async () => {
      newsForm.reset()
      document.getElementById('news-id').value = ''
      document.getElementById('news-content').value = ''
      document.getElementById('news-modal-title').textContent = 'Create News & Event'
      document.getElementById('news-published').checked = true
      openModal('news-modal')
      await initOrUpdateNewsEditor('')
      setTimeout(() => {
        document.getElementById('news-title')?.focus()
      }, 60)
    })
  }

  const newsTitleInput = document.getElementById('news-title')
  const newsSlugInput = document.getElementById('news-slug')
  if (newsTitleInput && newsSlugInput) {
    newsTitleInput.addEventListener('input', () => {
      if (!document.getElementById('news-id').value) {
        newsSlugInput.value = slugify(newsTitleInput.value)
      }
    })
  }

  if (newsForm) {
    newsForm.addEventListener('submit', async (e) => {
      e.preventDefault()
      const id = document.getElementById('news-id').value
      const isEdit = Boolean(id)

      let contentString = ''
      if (newsEditorMode === 'text') {
        const textVal = document.getElementById('news-textarea')?.value || ''
        if (!textVal.trim()) {
          showToast('Please enter content for the article body.', 'error')
          document.getElementById('news-textarea')?.focus()
          return
        }
        const parsed = parseContentToEditorData(textVal)
        contentString = parsed && parsed.blocks?.length ? JSON.stringify(parsed) : ''
      } else {
        let editorData = null
        if (newsEditorInstance) {
          try {
            if (newsEditorInstance.isReady) await newsEditorInstance.isReady
            if (typeof newsEditorInstance.save === 'function') {
              editorData = await newsEditorInstance.save()
            }
          } catch (err) {
            console.error('Editor save error:', err)
          }
        }
        if (!editorData || isBlocksEmpty(editorData)) {
          const editables = document.querySelectorAll('#news-editorjs [contenteditable="true"]')
          const texts = Array.from(editables).map(e => e.innerText.trim()).filter(Boolean)
          if (texts.length) {
            editorData = { time: Date.now(), blocks: texts.map(t => ({ type: 'paragraph', data: { text: t } })) }
          }
        }
        if (!editorData || isBlocksEmpty(editorData)) {
          showToast('Please enter content for the article body.', 'error')
          return
        }
        contentString = JSON.stringify(editorData)
      }

      const honeypotVal = newsForm.querySelector('input[name="website"]')?.value || ''

      const payload = {
        website: honeypotVal,
        title: document.getElementById('news-title').value.trim(),
        slug: document.getElementById('news-slug').value.trim(),
        category: document.getElementById('news-category').value,
        event_date: document.getElementById('news-date').value || null,
        author: document.getElementById('news-author').value.trim(),
        image: document.getElementById('news-image').value,
        excerpt: document.getElementById('news-excerpt').value.trim(),
        content: contentString,
        meta_title: document.getElementById('news-meta-title').value.trim(),
        meta_description: document.getElementById('news-meta-desc').value.trim(),
        is_published: document.getElementById('news-published').checked,
      }

      const url = isEdit ? `/admin/api/news/${id}` : '/admin/api/news'
      const method = isEdit ? 'PUT' : 'POST'

      try {
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify(payload),
        })

        const data = await res.json()
        if (data.success) {
          showToast(isEdit ? 'News article updated successfully' : 'News article created successfully')
          closeModal('news-modal')
          setTimeout(() => window.location.reload(), 600)
        } else {
          showToast(data.error || 'Operation failed', 'error')
        }
      } catch (err) {
        showToast('Network error saving news article', 'error')
      }
    })
  }

  // Edit news button click handler
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-edit-news]')
    if (!btn) return
    const row = btn.closest('[data-news-data]')
    if (!row) return

    try {
      const data = JSON.parse(row.getAttribute('data-news-data'))
      document.getElementById('news-id').value = data.id
      document.getElementById('news-title').value = data.title || ''
      document.getElementById('news-slug').value = data.slug || ''
      document.getElementById('news-category').value = data.category || 'announcement'
      document.getElementById('news-date').value = data.event_date ? String(data.event_date).slice(0, 10) : ''
      document.getElementById('news-author').value = data.author || ''
      document.getElementById('news-image').value = data.image || 'calibration-lab'
      document.getElementById('news-excerpt').value = data.excerpt || ''
      document.getElementById('news-content').value = data.content || ''
      document.getElementById('news-meta-title').value = data.meta_title || ''
      document.getElementById('news-meta-desc').value = data.meta_description || ''
      document.getElementById('news-published').checked = Boolean(data.is_published)
      document.getElementById('news-modal-title').textContent = 'Edit News & Event'

      // Pre-fill text fallback textarea
      const parsedBlocks = parseContentToEditorData(data.content || '').blocks
      const textarea = document.getElementById('news-textarea')
      if (textarea) textarea.value = editorBlocksToText(parsedBlocks)

      openModal('news-modal')
      await initOrUpdateNewsEditor(data.content || '')
    } catch (err) {
      console.error(err)
    }
  })

  // Toggle news publish
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-news]')
    if (!btn) return
    const id = btn.getAttribute('data-toggle-news')

    try {
      const res = await fetch(`/admin/api/news/${id}/toggle`, {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken },
      })
      const data = await res.json()
      if (data.success) {
        showToast('Publication status updated')
        setTimeout(() => window.location.reload(), 400)
      } else {
        showToast(data.error || 'Failed to toggle status', 'error')
      }
    } catch {
      showToast('Network error toggling status', 'error')
    }
  })

  // Delete news
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-delete-news]')
    if (!btn) return
    const id = btn.getAttribute('data-delete-news')
    const title = btn.getAttribute('data-title') || 'this item'

    setConfirmModal('News Article', title, async () => {
      try {
        const res = await fetch(`/admin/api/news/${id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken },
        })
        const data = await res.json()
        if (data.success) {
          showToast('News article deleted successfully')
          setTimeout(() => window.location.reload(), 400)
        } else {
          showToast(data.error || 'Failed to delete news article', 'error')
        }
      } catch {
        showToast('Network error deleting item', 'error')
      }
    })
  })

  /**
   * BLOG POSTS
   */
  const blogForm = document.getElementById('blog-form')
  const btnAddBlog = document.getElementById('btn-add-blog')

  if (btnAddBlog) {
    btnAddBlog.addEventListener('click', async () => {
      blogForm.reset()
      document.getElementById('blog-id').value = ''
      document.getElementById('blog-content').value = ''
      document.getElementById('blog-modal-title').textContent = 'Create Technical Blog Post'
      document.getElementById('blog-published').checked = true
      openModal('blog-modal')
      await initOrUpdateBlogEditor('')
      setTimeout(() => {
        document.getElementById('blog-title')?.focus()
      }, 60)
    })
  }

  const blogTitleInput = document.getElementById('blog-title')
  const blogSlugInput = document.getElementById('blog-slug')
  if (blogTitleInput && blogSlugInput) {
    blogTitleInput.addEventListener('input', () => {
      if (!document.getElementById('blog-id').value) {
        blogSlugInput.value = slugify(blogTitleInput.value)
      }
    })
  }

  if (blogForm) {
    blogForm.addEventListener('submit', async (e) => {
      e.preventDefault()
      const id = document.getElementById('blog-id').value
      const isEdit = Boolean(id)

      let contentString = ''
      if (blogEditorMode === 'text') {
        const textVal = document.getElementById('blog-textarea')?.value || ''
        if (!textVal.trim()) {
          showToast('Please enter content for the article body.', 'error')
          document.getElementById('blog-textarea')?.focus()
          return
        }
        const parsed = parseContentToEditorData(textVal)
        contentString = parsed && parsed.blocks?.length ? JSON.stringify(parsed) : ''
      } else {
        let editorData = null
        if (blogEditorInstance) {
          try {
            if (blogEditorInstance.isReady) await blogEditorInstance.isReady
            if (typeof blogEditorInstance.save === 'function') {
              editorData = await blogEditorInstance.save()
            }
          } catch (err) {
            console.error('Editor save error:', err)
          }
        }
        if (!editorData || isBlocksEmpty(editorData)) {
          const editables = document.querySelectorAll('#blog-editorjs [contenteditable="true"]')
          const texts = Array.from(editables).map(e => e.innerText.trim()).filter(Boolean)
          if (texts.length) {
            editorData = { time: Date.now(), blocks: texts.map(t => ({ type: 'paragraph', data: { text: t } })) }
          }
        }
        if (!editorData || isBlocksEmpty(editorData)) {
          showToast('Please enter content for the article body.', 'error')
          return
        }
        contentString = JSON.stringify(editorData)
      }

      const honeypotVal = blogForm.querySelector('input[name="website"]')?.value || ''

      const payload = {
        website: honeypotVal,
        title: document.getElementById('blog-title').value.trim(),
        slug: document.getElementById('blog-slug').value.trim(),
        category: document.getElementById('blog-category').value,
        reading_time: document.getElementById('blog-read-time').value.trim(),
        author: document.getElementById('blog-author').value.trim(),
        image: document.getElementById('blog-image').value,
        excerpt: document.getElementById('blog-excerpt').value.trim(),
        content: contentString,
        meta_title: document.getElementById('blog-meta-title').value.trim(),
        meta_description: document.getElementById('blog-meta-desc').value.trim(),
        is_published: document.getElementById('blog-published').checked,
      }

      const url = isEdit ? `/admin/api/blogs/${id}` : '/admin/api/blogs'
      const method = isEdit ? 'PUT' : 'POST'

      try {
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify(payload),
        })

        const data = await res.json()
        if (data.success) {
          showToast(isEdit ? 'Blog post updated successfully' : 'Blog post published successfully')
          closeModal('blog-modal')
          setTimeout(() => window.location.reload(), 600)
        } else {
          showToast(data.error || 'Operation failed', 'error')
        }
      } catch (err) {
        showToast('Network error saving blog post', 'error')
      }
    })
  }

  // Edit blog button click handler
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-edit-blog]')
    if (!btn) return
    const row = btn.closest('[data-blog-data]')
    if (!row) return

    try {
      const data = JSON.parse(row.getAttribute('data-blog-data'))
      document.getElementById('blog-id').value = data.id
      document.getElementById('blog-title').value = data.title || ''
      document.getElementById('blog-slug').value = data.slug || ''
      document.getElementById('blog-category').value = data.category || 'guides'
      document.getElementById('blog-read-time').value = data.reading_time || '5 min read'
      document.getElementById('blog-author').value = data.author || ''
      document.getElementById('blog-image').value = data.image || 'pipes'
      document.getElementById('blog-excerpt').value = data.excerpt || ''
      document.getElementById('blog-content').value = data.content || ''
      document.getElementById('blog-meta-title').value = data.meta_title || ''
      document.getElementById('blog-meta-desc').value = data.meta_description || ''
      document.getElementById('blog-published').checked = Boolean(data.is_published)
      document.getElementById('blog-modal-title').textContent = 'Edit Blog Post'

      // Pre-fill text fallback textarea
      const parsedBlocks = parseContentToEditorData(data.content || '').blocks
      const textarea = document.getElementById('blog-textarea')
      if (textarea) textarea.value = editorBlocksToText(parsedBlocks)

      openModal('blog-modal')
      await initOrUpdateBlogEditor(data.content || '')
    } catch (err) {
      console.error(err)
    }
  })

  // Toggle blog publish
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-blog]')
    if (!btn) return
    const id = btn.getAttribute('data-toggle-blog')

    try {
      const res = await fetch(`/admin/api/blogs/${id}/toggle`, {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken },
      })
      const data = await res.json()
      if (data.success) {
        showToast('Publication status updated')
        setTimeout(() => window.location.reload(), 400)
      } else {
        showToast(data.error || 'Failed to toggle status', 'error')
      }
    } catch {
      showToast('Network error toggling status', 'error')
    }
  })

  // Delete blog
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-delete-blog]')
    if (!btn) return
    const id = btn.getAttribute('data-delete-blog')
    const title = btn.getAttribute('data-title') || 'this post'

    setConfirmModal('Blog Post', title, async () => {
      try {
        const res = await fetch(`/admin/api/blogs/${id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken },
        })
        const data = await res.json()
        if (data.success) {
          showToast('Blog post deleted successfully')
          setTimeout(() => window.location.reload(), 400)
        } else {
          showToast(data.error || 'Failed to delete blog post', 'error')
        }
      } catch {
        showToast('Network error deleting item', 'error')
      }
    })
  })

  /**
   * JOB POSTINGS
   */
  const jobForm = document.getElementById('job-form')
  const btnAddJob = document.getElementById('btn-add-job')

  if (btnAddJob) {
    btnAddJob.addEventListener('click', () => {
      jobForm.reset()
      document.getElementById('job-id').value = ''
      document.getElementById('job-modal-title').textContent = 'Post New Career Opportunity'
      document.getElementById('job-active').checked = true
      openModal('job-modal')
    })
  }

  const jobTitleInput = document.getElementById('job-title')
  const jobSlugInput = document.getElementById('job-slug')
  if (jobTitleInput && jobSlugInput) {
    jobTitleInput.addEventListener('input', () => {
      if (!document.getElementById('job-id').value) {
        jobSlugInput.value = slugify(jobTitleInput.value)
      }
    })
  }

  if (jobForm) {
    jobForm.addEventListener('submit', async (e) => {
      e.preventDefault()
      const id = document.getElementById('job-id').value
      const isEdit = Boolean(id)

      const honeypotVal = jobForm.querySelector('input[name="website"]')?.value || ''

      const getVal = (id) => document.getElementById(id)?.value?.trim() || ''

      const payload = {
        website: honeypotVal,
        title: getVal('job-title'),
        slug: getVal('job-slug'),
        department: document.getElementById('job-department')?.value || 'calibration',
        location: getVal('job-location'),
        type: document.getElementById('job-type')?.value || 'Full-time',
        experience: getVal('job-experience'),
        description: getVal('job-description'),
        requirements: getVal('job-requirements'),
        benefits: getVal('job-benefits'),
        closing_date: document.getElementById('job-closing-date')?.value || null,
        meta_title: getVal('job-meta-title'),
        meta_description: getVal('job-meta-desc'),
        is_active: Boolean(document.getElementById('job-active')?.checked),
      }

      const url = isEdit ? `/admin/api/jobs/${id}` : '/admin/api/jobs'
      const method = isEdit ? 'PUT' : 'POST'

      try {
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify(payload),
        })

        const data = await res.json()
        if (data.success) {
          showToast(isEdit ? 'Job posting updated successfully' : 'Job opportunity posted successfully')
          closeModal('job-modal')
          setTimeout(() => window.location.reload(), 600)
        } else {
          showToast(data.error || 'Operation failed', 'error')
        }
      } catch (err) {
        showToast('Network error saving job posting', 'error')
      }
    })
  }

  // Edit job button click handler
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-edit-job]')
    if (!btn) return
    const row = btn.closest('[data-job-data]')
    if (!row) return

    try {
      const data = JSON.parse(row.getAttribute('data-job-data'))
      const setVal = (id, val) => {
        const el = document.getElementById(id)
        if (el) el.value = val
      }
      setVal('job-id', data.id ?? '')
      setVal('job-title', data.title || '')
      setVal('job-slug', data.slug || '')
      setVal('job-department', data.department || 'calibration')
      setVal('job-location', data.location || 'Kilsyth, Melbourne VIC')
      setVal('job-type', data.type || 'Full-time')
      setVal('job-experience', data.experience || '')
      setVal('job-description', data.description || '')
      setVal('job-requirements', data.requirements || '')
      setVal('job-benefits', data.benefits || '')
      setVal('job-closing-date', data.closing_date ? String(data.closing_date).slice(0, 10) : '')
      setVal('job-meta-title', data.meta_title || '')
      setVal('job-meta-desc', data.meta_description || '')
      const activeEl = document.getElementById('job-active')
      if (activeEl) activeEl.checked = Boolean(data.is_active)
      const titleEl = document.getElementById('job-modal-title')
      if (titleEl) titleEl.textContent = 'Edit Job Posting'
      openModal('job-modal')
    } catch (err) {
      console.error('[admin] Failed to populate job edit modal:', err)
      showToast('Could not open job editor. Please refresh the page.', 'error')
    }
  })

  // Toggle job active
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-job]')
    if (!btn) return
    const id = btn.getAttribute('data-toggle-job')

    try {
      const res = await fetch(`/admin/api/jobs/${id}/toggle`, {
        method: 'POST',
        headers: { 'X-CSRF-Token': csrfToken },
      })
      const data = await res.json()
      if (data.success) {
        showToast('Job listing status updated')
        setTimeout(() => window.location.reload(), 400)
      } else {
        showToast(data.error || 'Failed to toggle status', 'error')
      }
    } catch {
      showToast('Network error toggling status', 'error')
    }
  })

  // Delete job
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-delete-job]')
    if (!btn) return
    const id = btn.getAttribute('data-delete-job')
    const title = btn.getAttribute('data-title') || 'this position'

    setConfirmModal('Job Listing', title, async () => {
      try {
        const res = await fetch(`/admin/api/jobs/${id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken },
        })
        const data = await res.json()
        if (data.success) {
          showToast('Job posting deleted successfully')
          setTimeout(() => window.location.reload(), 400)
        } else {
          showToast(data.error || 'Failed to delete job posting', 'error')
        }
      } catch {
        showToast('Network error deleting item', 'error')
      }
    })
  })

  // Confirmation Modal
  let activeConfirmAction = null
  function setConfirmModal(type, title, actionFn) {
    document.getElementById('confirm-item-type').textContent = type
    document.getElementById('confirm-item-title').textContent = title
    activeConfirmAction = actionFn
    openModal('confirm-modal')
  }

  const btnConfirmProceed = document.getElementById('btn-confirm-delete')
  if (btnConfirmProceed) {
    btnConfirmProceed.addEventListener('click', async () => {
      if (typeof activeConfirmAction === 'function') {
        closeModal('confirm-modal')
        await activeConfirmAction()
        activeConfirmAction = null
      }
    })
  }

  /**
   * MOBILE SIDEBAR TOGGLE
   */
  const sidebar = document.getElementById('admin-sidebar')
  const backdrop = document.getElementById('sidebar-backdrop')
  const toggleBtn = document.getElementById('mobile-sidebar-toggle')
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('-translate-x-full')
      backdrop?.classList.toggle('hidden')
    })
  }
  if (backdrop) {
    backdrop.addEventListener('click', () => {
      sidebar?.classList.add('-translate-x-full')
      backdrop.classList.add('hidden')
    })
  }

  /**
   * JOB APPLICATIONS (LEADS) HANDLERS
   */
  // Status dropdown change
  document.querySelectorAll('[data-app-status]').forEach((select) => {
    select.addEventListener('change', async (e) => {
      const id = select.getAttribute('data-app-status')
      const newStatus = select.value
      try {
        const res = await fetch(`/admin/api/applications/${id}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
          body: JSON.stringify({ status: newStatus }),
        })
        const data = await res.json()
        if (data.success) {
          showToast(`Application #${id} status updated to ${newStatus}`)
          select.className = `rounded-lg border text-xs font-semibold py-1 px-2.5 shadow-2xs transition-all cursor-pointer ${
            newStatus === 'new'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : newStatus === 'reviewing'
              ? 'bg-amber-50 border-amber-300 text-amber-800'
              : newStatus === 'shortlisted'
              ? 'bg-blue-50 border-blue-300 text-blue-800'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`
        } else {
          showToast(data.error || 'Failed to update status', 'error')
        }
      } catch {
        showToast('Network error updating status', 'error')
      }
    })
  })

  // Delete Job Application
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-delete-app]')
    if (!btn) return
    const id = btn.getAttribute('data-delete-app')
    const name = btn.getAttribute('data-name') || 'this applicant'

    setConfirmModal('Job Application', `Application from ${name} (ID: ${id})`, async () => {
      try {
        const res = await fetch(`/admin/api/applications/${id}`, {
          method: 'DELETE',
          headers: { 'X-CSRF-Token': csrfToken },
        })
        const data = await res.json()
        if (data.success) {
          showToast('Job application deleted successfully')
          setTimeout(() => window.location.reload(), 400)
        } else {
          showToast(data.error || 'Failed to delete application', 'error')
        }
      } catch {
        showToast('Network error deleting application', 'error')
      }
    })
  })

  // View Application Details Modal
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view-app]')
    if (!btn) return
    const row = btn.closest('[data-app-data]')
    if (!row) return

    try {
      const app = JSON.parse(row.getAttribute('data-app-data'))
      document.getElementById('modal-app-name').textContent = app.name || 'Candidate'
      document.getElementById('modal-app-ref').textContent = app.ref || ('#JOB-' + app.id)
      document.getElementById('modal-app-role').textContent = app.role || 'General Application'
      document.getElementById('modal-app-area').textContent = app.area || 'calibration'
      
      const emailLink = document.getElementById('modal-app-email')
      emailLink.textContent = app.email || '-'
      emailLink.href = app.email ? 'mailto:' + app.email : '#'
      
      const phoneLink = document.getElementById('modal-app-phone')
      phoneLink.textContent = app.phone || 'No phone provided'
      phoneLink.href = app.phone ? 'tel:' + app.phone : '#'
      
      document.getElementById('modal-app-date').textContent = app.created_at ? new Date(app.created_at).toLocaleString('en-AU') : '-'
      document.getElementById('modal-app-message').textContent = app.message || '(No cover message provided)'
      
      const resumeContainer = document.getElementById('modal-app-resume-container')
      const resumeBtn = document.getElementById('modal-app-resume-btn')
      if (app.resume_filename) {
        resumeContainer.classList.remove('hidden')
        resumeBtn.href = `/admin/api/applications/${app.id}/resume`
        const sizeText = app.resume_size ? ` (${(app.resume_size / 1024 / 1024).toFixed(1)} MB)` : ''
        resumeBtn.querySelector('.resume-text').textContent = `Download ${app.resume_original_name || 'Resume'}${sizeText}`
      } else {
        resumeContainer.classList.add('hidden')
      }

      openModal('app-detail-modal')
    } catch (err) {
      console.error('Error displaying application details:', err)
    }
  })
})()
