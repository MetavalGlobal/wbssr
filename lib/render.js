/**
 * Render helper: renders a page through the shared layout with built <head> and JSON-LD schema.
 *
 * @param {import('express').Response} res
 * @param {object} options
 * @param {string} options.name Template name in views/pages/
 * @param {object} options.head Built head metadata object
 * @param {Array<object>} [options.jsonld] Schema.org JSON-LD blocks
 * @param {object} [options.extra] Page-specific template variables
 */
export function renderPage(res, { name, head, jsonld = [], extra = {} }) {
  res.render('layout', { page: name, head, jsonld, ...extra })
}
