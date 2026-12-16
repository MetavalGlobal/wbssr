import { getAllBlogPosts, getBlogPostBySlug } from '../lib/db.js'
import { img } from '../lib/assets.js'
import { buildHead, organizationSchema, breadcrumbSchema, blogPostingSchema } from '../lib/seo.js'
import { renderPage } from '../lib/render.js'

const BLOG_CATEGORIES = ['guides', 'calibration', 'technology', 'applications', 'maintenance']

const BLOG_CATEGORY_LABELS = {
  guides: 'Engineering Guides',
  calibration: 'Traceable Calibration',
  technology: 'Sensor Technology',
  applications: 'Process Applications',
  maintenance: 'Field Maintenance',
}

/**
 * GET /blog
 */
export async function getBlogs(req, res, next) {
  try {
    const { m, locale, lp } = res.locals
    const cat = BLOG_CATEGORIES.includes(req.query.category) ? req.query.category : null
    const posts = await getAllBlogPosts({ publishedOnly: true, category: cat })

    const title = 'Technical Blog & Instrumentation Insights'
    const intro = 'Practical engineering guides, calibration metrology insights, and technical sensor evaluations from Australian industrial specialists.'
    const head = buildHead({ m, locale, pathname: '/blog', title, description: intro })
    const crumbs = [[m.common.home, lp('/')], [title, lp('/blog')]]

    renderPage(res, {
      name: 'blog',
      head,
      jsonld: [organizationSchema(), breadcrumbSchema(crumbs)],
      extra: {
        posts,
        cat,
        categories: BLOG_CATEGORIES,
        categoryLabels: BLOG_CATEGORY_LABELS,
        pageTitle: title,
        pageIntro: intro,
      },
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /blog/:slug
 */
export async function getBlogPost(req, res, next) {
  try {
    const { m, locale, lp } = res.locals
    const post = await getBlogPostBySlug(req.params.slug)
    if (!post || !post.is_published) {
      return next()
    }

    const allPosts = await getAllBlogPosts({ publishedOnly: true, limit: 4 })
    const related = allPosts.filter((p) => p.id !== post.id).slice(0, 3)

    const pic = img(post.image || 'pipes')
    const image = pic.url
    const head = buildHead({
      m,
      locale,
      pathname: `/blog/${post.slug}`,
      title: post.meta_title || post.title,
      description: post.meta_description || post.excerpt,
      ogType: 'article',
      image,
    })

    const crumbs = [
      [m.common.home, lp('/')],
      ['Technical Blog', lp('/blog')],
      [post.title],
    ]

    const schema = blogPostingSchema({
      title: post.title,
      description: post.excerpt,
      datePublished: post.created_at ? new Date(post.created_at).toISOString() : undefined,
      dateModified: post.updated_at ? new Date(post.updated_at).toISOString() : undefined,
      author: post.author,
      image,
      url: lp(`/blog/${post.slug}`),
    })

    renderPage(res, {
      name: 'blog-post',
      head,
      jsonld: [organizationSchema(), schema, breadcrumbSchema(crumbs)],
      extra: {
        post,
        related,
        categoryLabels: BLOG_CATEGORY_LABELS,
      },
    })
  } catch (err) {
    next(err)
  }
}
