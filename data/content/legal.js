import { COMPANY as C, LEGAL } from '../company.js'

/**
 * Legal page bodies. Published in English only (translations of legal text need legal approval).
 * Privacy Policy and Terms & Conditions carry the official W&B Instruments wording (Effective July 16, 2025).
 * Copyright carries the v9 wording; other legal pages are placeholders stating facts about this website.
 * `[[TBC: ...]]` renders as a visible "to be confirmed" marker.
 */
const ENTITY = `${C.legalName} (ABN ${C.abn}, ACN ${C.acn})`

const placeholder = (lead, willContain, facts = []) => ({
  kind: 'placeholder',
  lead,
  sections: [
    { id: 'contains', title: 'What this page will contain', body: [{ ul: willContain }] },
    ...(facts.length ? [{ id: 'facts', title: 'What we can say about this website today', body: [{ ul: facts }] }] : []),
  ],
})

export const LEGAL_DOCS = {
  privacy: {
    kind: 'published',
    effective: 'July 16, 2025 (Updated November 2026)',
    lead: `${C.legalName} (ABN ${C.abn}, ACN ${C.acn}) (“Company”, “we”, “our”, or “us”) respects your privacy and is committed to protecting the personal data you share with us.`,
    sections: [
      {
        id: 'introduction',
        title: '1. Introduction & Entity Identification',
        body: [
          { p: `${C.legalName} (ABN ${C.abn}, ACN ${C.acn}), operating from ${C.addressLine}, respects your privacy and is committed to protecting the personal data you share with us. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website [www.wandbinstruments.com.au](https://www.wandbinstruments.com.au) (“Website”) or submit enquiries and career applications.` },
        ],
      },
      {
        id: 'privacy-act-1988',
        title: '2. Australian Privacy Act 1988 (Cth) Status',
        body: [
          { p: `Confirmation of applicability under the Australian Privacy Act 1988 (Cth): ${C.legalName} (ABN ${C.abn} / ACN ${C.acn}) has an annual turnover under A$3,000,000.` },
          { p: `Under section 6D of the Privacy Act 1988 (Cth), a small business operator with an annual turnover of A$3,000,000 or less is generally exempt from the mandatory requirements of the Australian Privacy Principles (APPs), unless a specific statutory exception applies (for example, providing a health service, trading in personal information, or acting as a contracted service provider to the Australian Government).` },
          { p: `Voluntary Privacy Commitment: Notwithstanding the small business turnover threshold under the Privacy Act 1988 (Cth), W&B Instruments voluntarily adheres to responsible data-handling practices aligned with the Australian Privacy Principles—including collecting only necessary business or recruitment details, never selling personal information, and maintaining strict technical safeguards over all enquiries and applicant records.` },
        ],
      },
      {
        id: 'information-we-collect',
        title: '3. Information We Collect',
        body: [
          { p: 'We may collect and process the following types of personal information:' },
          {
            ul: [
              'Name, job title, company name',
              'Email address, phone number, and other contact details',
              'Shipping and billing addresses',
              'IP address, browser type, and usage data',
              'Any other information you voluntarily provide via enquiry forms, calibration requests, or job application CVs',
            ],
          },
        ],
      },
      {
        id: 'how-we-use-information',
        title: '4. How We Use Your Information',
        body: [
          { p: 'We use your personal data to:' },
          {
            ul: [
              'Provide and deliver our products and calibration services',
              'Respond to your inquiries or requests for quotes',
              'Assess career applications and expressions of interest',
              'Improve our website and services',
              'Send important communications or marketing (with consent)',
              'Comply with legal obligations',
            ],
          },
        ],
      },
      {
        id: 'sharing-information',
        title: '5. Sharing of Your Information',
        body: [
          { p: 'We do not sell your data. We may share your information with:' },
          {
            ul: [
              'Our internal departments for order processing, calibration, recruitment, and support',
              'Third-party service providers for web hosting, logistics, or analytics',
              'Government authorities where required by law',
              'Affiliates or subsidiaries as necessary',
            ],
          },
        ],
      },
      {
        id: 'cookies-tracking',
        title: '6. Cookies and Tracking Technologies',
        body: [
          { p: 'We use strictly necessary session cookies and browser storage to protect admin authentication, maintain security CSRF tokens, and remember your preferred theme, language, and region selection. You may control cookie preferences through your browser settings.' },
        ],
      },
      {
        id: 'data-retention',
        title: '7. Data Retention',
        body: [
          { p: 'We retain your personal information only as long as necessary to fulfill the purposes outlined in this policy unless a longer retention period is required by law.' },
        ],
      },
      {
        id: 'data-security',
        title: '8. Data Security',
        body: [
          { p: 'We implement appropriate technical and organizational measures—including HTTPS encryption, strict Content Security Policy headers, CSRF verification, rate limiting, and restricted server-side file storage—to secure your personal data from unauthorized access, alteration, disclosure, or destruction.' },
        ],
      },
      {
        id: 'your-rights',
        title: '9. Your Rights',
        body: [
          { p: 'You have the right to:' },
          {
            ul: [
              'Access the personal data we hold about you',
              'Request correction of inaccurate or incomplete data',
              'Request deletion of your data (where applicable)',
              'Object to or restrict certain data processing',
              'Withdraw consent at any time for marketing communications',
            ],
          },
        ],
      },
      {
        id: 'third-party-links',
        title: '10. Third-Party Links',
        body: [
          { p: 'Our Website may contain links to external websites not operated by us. We are not responsible for the content or privacy practices of those sites.' },
        ],
      },
      {
        id: 'childrens-privacy',
        title: '11. Children’s Privacy',
        body: [
          { p: 'Our Website and services are not intended for individuals under the age of 18. We do not knowingly collect data from children.' },
        ],
      },
      {
        id: 'changes-to-policy',
        title: '12. Changes to This Privacy Policy',
        body: [
          { p: 'We may update this Privacy Policy periodically. Any changes will be posted on this page with an updated revision date.' },
        ],
      },
      {
        id: 'contact-us',
        title: '13. Contact Us',
        body: [
          { p: `If you have any questions or concerns regarding this Privacy Policy or our data practices, please contact ${C.legalName} (ABN ${C.abn}, ACN ${C.acn}) at:` },
          {
            ul: [
              `Address: ${C.addressLine}`,
              'Email: [sales@wandbinstruments.com](mailto:sales@wandbinstruments.com)',
              'Phone: [+61 3 9729 2112](tel:+61397292112)',
            ],
          },
        ],
      },
    ],
  },
  terms: {
    kind: 'published',
    effective: 'July 16, 2025',
    lead: 'Terms and conditions governing the access, use of our website, and quotation or purchase of products and services from W&B Instruments.',
    sections: [
      {
        id: 'about-wb-instruments',
        title: '1. About W&B Instruments',
        body: [
          { p: 'W&B Instruments is an Australian industrial instrumentation company providing supply, testing, and calibration services for measurement instruments, valves, flow meters, and pipeline accessories. We operate engineering and sales operations across Australia and internationally.' },
        ],
      },
      {
        id: 'acceptance-of-terms',
        title: '2. Acceptance of Terms',
        body: [
          { p: 'By accessing or using our Website, you:' },
          {
            ul: [
              'Confirm that you are legally capable of entering into binding contracts.',
              'Agree to abide by these Terms and all applicable laws and regulations.',
              'Acknowledge that these Terms may be updated or modified by us from time to time without prior notice.',
            ],
          },
        ],
      },
      {
        id: 'use-of-website',
        title: '3. Use of the Website',
        body: [
          { p: 'You agree to use the Website only for lawful purposes and in a way that does not:' },
          {
            ul: [
              'Violate any applicable laws or regulations.',
              'Infringe on the rights of others.',
              'Disrupt or harm the Website or our services.',
            ],
          },
        ],
      },
      {
        id: 'products-and-services',
        title: '4. Products & Services',
        body: [
          {
            p: 'W&B Instruments provides:',
          },
          {
            ul: [
              'Industrial valves, flow meters, and instrumentation products.',
              'OEM/ODM services.',
              'Custom manufacturing solutions.',
              'In-house flow calibration and testing services.',
            ],
          },
          { p: 'Note: All product specifications and images are for general reference and may vary by region or technical updates.' },
        ],
      },
      {
        id: 'quotation-and-orders',
        title: '5. Quotation & Order Terms',
        body: [
          { p: 'Quotations shared via the Website or email are valid for a limited time and subject to change. An order is only confirmed once a Purchase Order (PO) is accepted and acknowledged by W&B Instruments. Payment terms and delivery timelines are agreed upon in the formal quotation or contract. All shipments are subject to availability and factory conditions.' },
        ],
      },
      {
        id: 'pricing-and-taxes',
        title: '6. Pricing & Taxes',
        body: [
          { p: 'Prices are exclusive of all applicable taxes, duties, and shipping charges unless stated otherwise. Any applicable taxes and logistics charges will be added to the invoice as per law.' },
        ],
      },
      {
        id: 'shipping-and-delivery',
        title: '7. Shipping & Delivery',
        body: [
          { p: 'Delivery timelines mentioned are estimates and may change due to production, logistics, or customs delays. Risk of loss passes to the buyer upon dispatch from W&B Instruments’ facility or as per Incoterms defined in the PO. Claims for shortages or damage must be submitted within 7 days of receiving the goods.' },
        ],
      },
      {
        id: 'warranty-and-returns',
        title: '8. Warranty & Returns',
        body: [
          { p: 'W&B Instruments offers a standard warranty of 12 months from the date of commissioning or 18 months from dispatch, whichever is earlier. Warranty covers manufacturing defects only. It does not cover damage due to misuse, improper installation, modifications, or normal wear and tear. Returns must be authorized in writing and may be subject to a restocking fee.' },
        ],
      },
      {
        id: 'intellectual-property',
        title: '9. Intellectual Property',
        body: [
          { p: 'All content on this Website—including designs, product data, logos, brand names, technical drawings, and text—is the intellectual property of W&B Instruments or its licensors. You may not:' },
          {
            ul: [
              'Reproduce, republish, or redistribute content without written permission.',
              'Use W&B Instruments’ brand or logo without explicit authorization.',
            ],
          },
        ],
      },
      {
        id: 'limitation-of-liability',
        title: '10. Limitation of Liability',
        body: [
          { p: 'W&B Instruments shall not be liable for any indirect, incidental, special, or consequential damages arising out of:' },
          {
            ul: [
              'The use or inability to use this Website,',
              'Product performance beyond stated specifications,',
              'Delays or failures due to events beyond our control. Our maximum liability shall not exceed the value of the goods or services supplied.',
            ],
          },
        ],
      },
      {
        id: 'indemnity',
        title: '11. Indemnity',
        body: [
          { p: 'You agree to indemnify and hold harmless W&B Instruments, its directors, employees, and agents from any claims, damages, or expenses arising out of:' },
          {
            ul: [
              'Your use of the Website,',
              'Your violation of these Terms,',
              'Any breach of applicable laws or third-party rights.',
            ],
          },
        ],
      },
      {
        id: 'privacy-policy-reference',
        title: '12. Privacy Policy',
        body: [
          { p: 'Your privacy is important to us. Please refer to our [Privacy Policy](/legal/privacy) to understand how we collect, use, and protect your information.' },
        ],
      },
      {
        id: 'third-party-links-terms',
        title: '13. Third-Party Links',
        body: [
          { p: 'Our Website may contain links to third-party websites for your convenience. We are not responsible for the content, terms, or privacy practices of those sites.' },
        ],
      },
      {
        id: 'changes-to-terms',
        title: '14. Changes to Terms',
        body: [
          { p: 'We reserve the right to revise or update these Terms at any time. Updated terms will be posted on this page with the revised date. Continued use of the Website signifies acceptance.' },
        ],
      },
      {
        id: 'governing-law',
        title: '15. Governing Law & Jurisdiction',
        body: [
          { p: 'These Terms shall be governed by and construed in accordance with the laws of Victoria, Australia (or the local jurisdiction of W&B Instruments servicing your region). All disputes shall be subject to the exclusive jurisdiction of the courts located in Victoria, Australia, unless agreed otherwise.' },
        ],
      },
    ],
  },
  copyright: {
    kind: 'draft',
    lead: 'Who owns the content on this website, how you may use it, and how to raise a concern.',
    sections: [
      { id: 'notice', title: 'Copyright notice', body: [
        { p: `The content of this website, including its text, design, graphics and the W&B Instruments name and logo, is owned by or licensed to ${ENTITY}, unless we say otherwise. ${LEGAL.contentOwnershipConfirmed ? '' : '[[TBC: that W&B owns, or is licensed to use, all text, photographs and graphics, including manufacturer product images]]'}` },
        { p: 'It is protected by copyright and other laws, including the Copyright Act 1968 (Cth).' },
      ] },
      { id: 'third', title: 'Third-party brands and material', body: [
        { p: 'The names, logos and trade marks of the manufacturers we represent, including Senseca, Delta OHM, Sensortherm, Status Instruments and Giussani, belong to their respective owners and are used to identify their products.' },
        { p: 'Metaval Engineering and Metaval Alloys are separate brands. Information on the Our Businesses pages is taken from their websites, which are linked on each page.' },
        { p: 'Images labelled “Studio render” are computer-generated illustrations. They do not show a specific manufacturer’s product or W&B’s premises.' },
      ] },
      { id: 'photos', title: 'Photo credits', body: [
        { p: 'Some industry photographs come from Wikimedia Commons and are used under the licences shown. They illustrate the industry and do not show W&B’s premises or customers.' },
        { p: 'Induction heating of a steel bar: C Paice, CC BY-SA 3.0 (creativecommons.org/licenses/by-sa/3.0). Source: commons.wikimedia.org/wiki/File:Induction_heating_of_bar.jpg. Resized.' },
        { p: 'Glass-making electric furnace: Paul Harrison, CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Source: commons.wikimedia.org/wiki/File:Glass-making_Electric_Furnace_1.jpg. Resized.' },
        { p: 'Weather station: Scott Bauer, USDA, public domain. Source: commons.wikimedia.org/wiki/File:Weather_Station_USDA.jpg.' },
      ] },
      { id: 'report', title: 'Reporting a concern', body: [{ p: `If you believe material on this website infringes your rights, email ${C.email} with the page address and details of your concern.` }] },
    ],
  },
  cookies: placeholder('How this website uses cookies and similar technologies.', ['The cookie policy approved by W&B Instruments', 'How to manage cookie choices, if cookies are introduced'], [
    'This website does not set cookies.',
    'It stores your language and country or region choice in your browser’s local storage, which you can clear at any time.',
  ]),
  imprint: placeholder('Company identification details.', ['Registered company details approved by W&B Instruments'], [
    `Company: ${C.legalName}, ABN ${C.abn}, ACN ${C.acn}`,
    `Address: ${C.addressLine}`,
    `Phone: ${C.phone} · Email: ${C.email}`,
  ]),
  accessibility: placeholder('Our approach to making this website accessible, and how to report a problem.', ['An accessibility statement approved by W&B Instruments', 'Known limitations and how to request information in another format'], [
    `If something on this website is hard to use, call ${C.phone} or email ${C.email} and we will help.`,
  ]),
  'communication-preferences': placeholder('How to choose which communications you receive from us.', ['How to subscribe to or unsubscribe from W&B communications, if W&B introduces them'], [
    'Sending an enquiry through this website does not add you to a mailing list.',
  ]),
  'resource-availability': placeholder('Availability of documents, datasheets and other resources.', ['Which resources W&B publishes, in which formats, and how to request them'], [
    'Datasheets are not yet published on this website; they can be requested from the Product Datasheets page.',
  ]),
  'do-not-sell': placeholder('Your choices about the sale or sharing of personal information.', ['W&B Instruments’ approved statement and request process'], [
    'The current Privacy Notice states that we do not sell your personal information.',
  ]),
  governance: placeholder('Information about W&B Instruments’ governance.', ['Governance information approved by W&B Instruments']),
  'machine-readable-files': placeholder('Machine-readable files published by W&B Instruments.', ['Any machine-readable disclosures W&B is required to or chooses to publish'], [
    'This website publishes sitemap.xml and robots.txt for search engines.',
  ]),
}
