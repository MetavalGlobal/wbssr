/**
 * Our Businesses: Forging, Casting, Flow and Valves.
 * Every fact in the content files under `businesses` comes from Metaval Engineering's own pages.
 */
export const METAVAL_URL = 'https://metaval.com/'

export const BUSINESSES = [
  { id: 'forging', image: 'business-forging', source: 'https://metaval.com/forging/', related: ['valves', 'casting'] },
  { id: 'casting', image: 'business-casting', source: 'https://metavalalloys.com/', related: ['forging', 'valves'] },
  { id: 'flow', image: 'business-flow', source: 'https://metaval.com/flow-measurement/', related: ['valves', 'forging'] },
  { id: 'valves', image: 'business-valves', source: 'https://metaval.com/valve/', related: ['flow', 'forging', 'casting'] },
]

export const businessById = (id) => BUSINESSES.find((b) => b.id === id)
