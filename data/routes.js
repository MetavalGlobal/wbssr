/** Every internal path is built here, so translated route segments can be added in one place later. */
const qs = (q) => (q && Object.keys(q).length ? '?' + new URLSearchParams(q).toString() : '')

export const to = {
  home: () => '/',
  industries: () => '/industries',
  industry: (id) => `/industries/${id}`,
  products: (q) => '/products' + qs(q),
  product: (id) => `/products/${id}`,
  solution: (id) => `/solutions/${id}`,
  businesses: () => '/businesses',
  business: (id) => `/businesses/${id}`,
  news: (cat) => '/news' + (cat ? `?category=${cat}` : ''),
  article: (id) => `/news/${id}`,
  blog: (cat) => '/blog' + (cat ? `?category=${cat}` : ''),
  blogPost: (id) => `/blog/${id}`,
  resources: () => '/resources',
  resource: (id) => `/resources/${id}`,
  support: (hash) => '/support' + (hash ? `#${hash}` : ''),
  about: (hash) => '/about' + (hash ? `#${hash}` : ''),
  careers: (hash) => '/careers' + (hash ? `#${hash}` : ''),
  contact: (q) => '/contact' + qs(q),
  legal: (id) => `/legal/${id}`,
  search: (q) => '/search' + (q ? `?q=${encodeURIComponent(q)}` : ''),
}
