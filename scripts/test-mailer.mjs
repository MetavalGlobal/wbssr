import assert from 'node:assert/strict'
import {
  isGraphConfigured,
  resetTokenCache,
  sendGraphMail,
  dispatchContactEmails,
  escapeHtml,
} from '../lib/mailer.js'

async function run() {
  console.log('--- Testing Microsoft Graph Mailer Architecture ---')

  // 1. Placeholder detection
  assert.equal(isGraphConfigured({ tenantId: 'your_azure_directory_tenant_id_here', clientId: 'a', clientSecret: 'b', senderEmail: 'x@y.com' }), false)
  assert.equal(isGraphConfigured({ tenantId: 't-123', clientId: 'c-123', clientSecret: 's-123', senderEmail: 'sales@wandbinstruments.com' }), true)
  console.log('✓ Placeholder & configuration detection verified')

  // 2. HTML escaping XSS prevention
  assert.equal(escapeHtml('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;')
  console.log('✓ HTML escaping / email XSS sanitization verified')

  // 3. Dry-run when unconfigured (pass explicit placeholder config so real .env credentials are never called)
  const dryRes = await dispatchContactEmails(
    {
      ref: 'WB-TEST-001',
      name: 'Test Lead',
      company: 'Acme Industrial',
      email: 'buyer@acme.com.au',
      phone: '+61 3 9000 0000',
      type: 'quote',
      subject: 'product:ir-temperature',
      message: 'Need quote for Sensortherm pyrometer up to 1200 C.',
      locale: 'en-AU',
    },
    {
      cfg: {
        tenantId: 'your_azure_directory_tenant_id_here',
        clientId: 'your_azure_application_client_id_here',
        clientSecret: 'your_azure_client_secret_value_here',
        senderEmail: 'sales@wandbinstruments.com',
        recipients: ['sales@wandbinstruments.com'],
      },
    }
  )
  assert.equal(dryRes.lead.ok, true)
  assert.equal(dryRes.lead.dryRun, true)
  assert.equal(dryRes.thankYou.ok, true)
  assert.equal(dryRes.thankYou.dryRun, true)
  console.log('✓ Graceful dry-run fallback when placeholders are present verified')

  // 4. Full Graph OAuth2 + sendMail protocol + concurrent token caching verification
  resetTokenCache()
  let tokenCalls = 0
  const sentPayloads = []

  const mockCfg = {
    tenantId: '11111111-2222-3333-4444-555555555555',
    clientId: 'app-client-id-abc',
    clientSecret: 'super-secret-xyz',
    senderEmail: 'sales@wandbinstruments.com',
    recipients: ['sales@wandbinstruments.com', 'engineering@wandbinstruments.com'],
    replyTo: 'sales@wandbinstruments.com',
    saveToSentItems: true,
  }

  const mockFetch = async (url, init) => {
    if (String(url).includes('/oauth2/v2.0/token')) {
      tokenCalls++
      assert.equal(init.method, 'POST')
      assert.ok(init.body.includes('grant_type=client_credentials'))
      assert.ok(init.body.includes('scope=https%3A%2F%2Fgraph.microsoft.com%2F.default'))
      return new Response(JSON.stringify({ access_token: `token-${tokenCalls}`, expires_in: 3600 }), { status: 200 })
    }
    if (String(url).includes('/sendMail')) {
      assert.equal(init.method, 'POST')
      assert.ok(url.includes('/v1.0/users/sales%40wandbinstruments.com/sendMail'))
      assert.ok(init.headers.Authorization.startsWith('Bearer token-'))
      const parsed = JSON.parse(init.body)
      sentPayloads.push(parsed)
      return new Response('', { status: 202 })
    }
    throw new Error('Unexpected fetch URL: ' + url)
  }

  const result = await dispatchContactEmails(
    {
      ref: 'WB-2026-999',
      name: 'Alice <Engineer>',
      company: 'Metals & Co',
      email: 'alice@metals.com.au',
      phone: '+61 400 111 222',
      type: 'technical',
      subject: 'calibration',
      message: 'Looking for <script>bad()</script> calibration up to 1500 C.',
      locale: 'en-AU',
      at: '2026-11-25T07:00:00.000Z',
    },
    { cfg: mockCfg, fetchImpl: mockFetch }
  )

  assert.equal(tokenCalls, 1, 'Expected exactly 1 OAuth2 token call for parallel emails via caching/deduplication')
  assert.equal(sentPayloads.length, 2, 'Expected 2 emails dispatched (lead alert + customer thank-you)')
  assert.equal(result.lead.ok, true)
  assert.equal(result.lead.dryRun, false)
  assert.equal(result.thankYou.ok, true)
  assert.equal(result.thankYou.dryRun, false)

  const leadMsg = sentPayloads.find((p) => p.message.subject.includes('[New Lead WB-2026-999]')).message
  const thankMsg = sentPayloads.find((p) => p.message.subject.includes('Thank you for contacting W&B Instruments')).message
  assert.ok(leadMsg, 'Lead notification email missing')
  assert.ok(thankMsg, 'Customer thank-you email missing')
  assert.equal(leadMsg.toRecipients.length, 2)
  assert.equal(leadMsg.replyTo[0].emailAddress.address, 'alice@metals.com.au')
  assert.ok(!leadMsg.body.content.includes('<script>'), 'XSS tag must be escaped in email HTML')
  assert.ok(leadMsg.body.content.includes('&lt;script&gt;bad()&lt;/script&gt;'))
  assert.equal(thankMsg.toRecipients[0].emailAddress.address, 'alice@metals.com.au')
  assert.ok(thankMsg.body.content.includes('WB-2026-999'))
  assert.ok(thankMsg.body.content.includes('13 679 116 897'))
  console.log('✓ OAuth2 token caching, Graph /sendMail payloads, replyTo & auto-reply verified')

  // 5. Verify 401 token refresh retry
  let sendAttempt = 0
  const retryFetch = async (url) => {
    if (String(url).includes('/oauth2/v2.0/token')) {
      tokenCalls++
      return new Response(JSON.stringify({ access_token: `refreshed-${tokenCalls}`, expires_in: 3600 }), { status: 200 })
    }
    sendAttempt++
    if (sendAttempt === 1) return new Response('Token expired', { status: 401 })
    return new Response('', { status: 202 })
  }

  const retryRes = await sendGraphMail(
    { to: 'sales@wandbinstruments.com', subject: 'Retry check', htmlBody: '<p>Hi</p>' },
    { cfg: mockCfg, fetchImpl: retryFetch }
  )
  assert.equal(retryRes.ok, true)
  assert.equal(sendAttempt, 2)
  console.log('✓ 401 expired-token automatic refresh & retry verified')

  resetTokenCache()
  console.log('\nALL MS GRAPH MAILER CHECKS PASSED!')
}

run().catch((err) => {
  console.error('[mailer-test] FAILED:', err)
  process.exit(1)
})
