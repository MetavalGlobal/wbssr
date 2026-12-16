import { NEWS_CATEGORIES, CATEGORY_IMAGE, newsById } from '../data/site.js'
import { getAllNewsEvents, getNewsEventBySlug, getNewsEventById } from '../lib/db.js'
import { img } from '../lib/assets.js'
import { buildHead, organizationSchema, breadcrumbSchema, articleSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

/**
 * Controller for News list
 */
export async function getNews(req, res, next) {
  try {
    const { m, locale, lp } = res.locals
    const cat = NEWS_CATEGORIES.includes(req.query.category) ? req.query.category : null
    
    // Dynamic query from MySQL
    const newsItems = await getAllNewsEvents({ publishedOnly: true, category: cat })

    const head = buildHead({ m, locale, pathname: '/news', title: m.news.title, description: m.news.intro })
    const crumbs = [[m.common.home, lp('/')], [m.news.title, lp('/news')]]

    renderPage(res, {
      name: 'news',
      head,
      jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
      extra: { cat, newsItems },
    })
  } catch (err) {
    next(err)
  }
}

/**
 * Controller for Single News Article detail
 */
export async function getNewsArticleById(req, res, next) {
  try {
    const { m, locale, lp } = res.locals
    const param = req.params.id

    // Try finding by slug first, then by numeric id, then fallback to static items
    let n = await getNewsEventBySlug(param)
    if (!n && /^\d+$/.test(param)) {
      n = await getNewsEventById(Number(param))
    }
    if (!n) {
      n = newsById(param)
    }

    if (!n) return next()

    // Title, excerpt, and content
    const title = n.title || (m.news.items[n.id]?.title ?? 'News Article')
    const excerpt = n.excerpt || (m.news.items[n.id]?.excerpt ?? '')
    const content = n.content || (m.news.items[n.id]?.body ? m.news.items[n.id].body.join('\n\n') : '')
    const picName = n.image || CATEGORY_IMAGE[n.category] || 'calibration-lab'
    const image = img(picName).url
    const eventDate = n.event_date ? (n.event_date instanceof Date ? n.event_date.toISOString().slice(0, 10) : String(n.event_date)) : n.date

    const head = buildHead({
      m,
      locale,
      pathname: `/news/${n.slug || n.id}`,
      title: n.meta_title || title,
      description: n.meta_description || excerpt,
      ogType: 'article',
      image,
    })

    const crumbs = [[m.common.home, lp('/')], [m.news.title, lp('/news')], [title]]
    const schema = articleSchema({
      title,
      description: excerpt,
      datePublished: eventDate,
      author: n.author || 'W&B Instruments',
      image,
      url: lp(`/news/${n.slug || n.id}`),
    })

    // Fetch related articles
    const allRecent = await getAllNewsEvents({ publishedOnly: true, limit: 4 })
    const more = allRecent.filter((x) => x.id !== n.id && x.slug !== n.slug).slice(0, 3)

    renderPage(res, {
      name: 'article',
      head,
      jsonld: [organizationSchema(), schema, breadcrumbSchema(crumbs)],
      extra: {
        n: {
          ...n,
          title,
          excerpt,
          content,
          date: eventDate,
          image: picName,
          slug: n.slug || n.id,
        },
        more,
      },
    })
  } catch (err) {
    next(err)
  }
}
