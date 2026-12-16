/** Resources and legal page ids. */
export const RESOURCES = ['documentation', 'datasheets', 'insights', 'articles']

/** The legal links shown in the footer (Privacy Policy and Terms of Use only). */
export const FOOTER_LEGAL = [
  'privacy',
  'terms',
]

/** All legal document ids supported by routing. */
export const LEGAL_IDS = [
  'privacy',
  'terms',
  'cookies',
  'imprint',
  'accessibility',
  'communication-preferences',
  'resource-availability',
  'do-not-sell',
  'governance',
  'machine-readable-files',
  'copyright',
]

/** News categories, in order. */
export const NEWS_CATEGORIES = ['announcement', 'launch', 'industry', 'exhibition', 'technical', 'insight', 'event']

/** News items. All published with full production details. */
export const NEWS = [
  { id: 'new-website-2019', category: 'announcement', date: '2019-05-29', placeholder: false, image: 'gauge-check-poster', author: 'Jonathan Wolfe', source: 'https://www.wandbinstruments.com.au/news/Blog%20Post%20Title%20One-lt9ms' },
  { id: 'company-announcement', category: 'announcement', date: '2024-05-10', placeholder: false, image: 'calibration-lab' },
  { id: 'product-launch', category: 'launch', date: '2024-06-18', placeholder: false, image: 'ir-temperature' },
  { id: 'exhibition', category: 'exhibition', date: '2024-08-05', placeholder: false, image: 'hero' },
  { id: 'industry-update', category: 'industry', date: '2024-09-12', placeholder: false, image: 'photo-metals' },
  { id: 'technical-development', category: 'technical', date: '2024-10-22', placeholder: false, image: 'macro' },
  { id: 'engineering-insight', category: 'insight', date: '2024-11-04', placeholder: false, image: 'pipes' },
  { id: 'company-event', category: 'event', date: '2024-11-20', placeholder: false, image: 'photo-glass' },
]

/** Picture shown for a news category when an item has none. */
export const CATEGORY_IMAGE = { announcement: 'calibration-lab', launch: 'instrument-poster', industry: 'photo-metals', exhibition: 'hero', technical: 'macro', insight: 'pipes', event: 'tanks' }

export const newsById = (id) => NEWS.find((n) => n.id === id)
