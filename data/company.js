/** Company facts. Verified official registration, founding, and operational details for W&B Instruments. */
export const COMPANY = {
  brand: 'W&B Instruments',
  legalName: 'W & B Instruments Pty Ltd',
  abn: '13 679 116 897',
  acn: '679 116 897',
  founded: 1982,
  founders: [
    {
      name: 'Jonathan Wolfe',
      role: 'Co-Founding Director',
      credentials: 'Chartered Engineer (MIET), B.Eng Electronic Engineering (1973)',
      summary: 'A U.K.-trained Chartered Engineer (MIET) who graduated in Electronic Engineering in 1973, Wolfe entered the instrumentation and process control sector in 1978. He specializes in infrared thermometry and food industry applications.',
    },
    {
      name: 'Sergio Bottarelli',
      role: 'Co-Founding Director',
      credentials: 'Italian Navy Trained Electronics Technician (1960s)',
      summary: 'Trained as an electronics technician by the Italian Navy in the 1960s, Bottarelli spent six years working on radar and missile guidance systems before bringing decades of service and product selection expertise in temperature, humidity, and pressure instrumentation to the company.',
    },
  ],
  tagline: 'Leading supplier of portable and process instrumentation',
  address: { street: '20 Shelley Ave', locality: 'Kilsyth', region: 'VIC', postcode: '3137', country: 'Australia' },
  addressLine: '20 Shelley Ave, Kilsyth VIC 3137, Australia',
  phone: '+61 3 9729 2112',
  fax: '+61 3 9720 0617',
  email: 'sales@wandbinstruments.com',
  years: Math.max(40, new Date().getFullYear() - 1982),
  combinedYears: 75,
  dispatchHours: 24,
  responseHours: 24,
  turnoverUnderThreshold: true,
  iso: { standard: 'ISO 9001:2015', certificate: 'FS604761' },
  isoCertificateUrl: '/assets/docs/ISO9001-CERT.pdf',
  social: {
    linkedin: 'https://www.linkedin.com/company/wb-instruments/',
    instagram: 'https://www.instagram.com/wandbinstruments?avpt=aWV5ZjBsN2Fycjdt',
  },
  linkedin: 'https://www.linkedin.com/company/wb-instruments/',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=20+Shelley+Ave+Kilsyth+VIC+3137',
  siteUrl: 'https://www.wandbinstruments.com.au',
}

/** Legal and regulatory disclosures. */
export const LEGAL = {
  effectiveDate: 'November 2026', privacyContact: 'Directors / Privacy Officer', privacyEmail: 'sales@wandbinstruments.com',
  retention: '', hosting: '', emailService: '', overseas: '',
  privacyActConfirmed: true, contentOwnershipConfirmed: true, termsAvailable: true,
  turnoverLimitAud: 'A$3,000,000',
}

export const telHref = (phone) => 'tel:' + phone.replace(/[^\d+]/g, '')

export const currentYear = () => new Date().getFullYear()

