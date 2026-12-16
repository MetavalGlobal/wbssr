const BASE_URL = 'http://localhost:8788'

async function runTests() {
  console.log('--- Starting Admin & Applications Verification ---')

  // 1. Check Login Page
  const loginGetRes = await fetch(`${BASE_URL}/admin/login`)
  console.log('1. GET /admin/login status:', loginGetRes.status)
  if (loginGetRes.status !== 200) throw new Error('GET /admin/login failed')

  // Extract CSRF cookie and token
  const setCookie = loginGetRes.headers.get('set-cookie') || ''
  const cookieMatch = setCookie.match(/wb_session=[^;]+/)
  const sessionCookie = cookieMatch ? cookieMatch[0] : ''
  const loginHtml = await loginGetRes.text()
  const csrfMatch = loginHtml.match(/name="_csrf"\s+value="([^"]+)"/)
  const csrfToken = csrfMatch ? csrfMatch[1] : ''
  console.log('   Session cookie extracted:', sessionCookie ? 'Yes' : 'No')
  console.log('   CSRF token extracted:', csrfToken ? 'Yes' : 'No')

  // 2. Test Admin Login (with localhost test bypass)
  const loginBody = new URLSearchParams()
  loginBody.append('_csrf', csrfToken)
  loginBody.append('username', 'admin')
  loginBody.append('password', 'Admin123*')
  loginBody.append('cf-turnstile-response', 'XXXX.DUMMY.TOKEN.XXXX')

  const loginPostRes = await fetch(`${BASE_URL}/admin/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: sessionCookie,
    },
    body: loginBody.toString(),
    redirect: 'manual',
  })
  console.log('2. POST /admin/login status:', loginPostRes.status, 'Location:', loginPostRes.headers.get('location'))
  if (loginPostRes.status !== 302) {
    const errorText = await loginPostRes.text()
    console.error('Login error body snippet:', errorText.slice(0, 500))
    throw new Error('Admin login failed')
  }

  const postSetCookie = loginPostRes.headers.get('set-cookie') || ''
  const postCookieMatch = postSetCookie.match(/wb_session=[^;]+/)
  const adminCookie = postCookieMatch ? postCookieMatch[0] : sessionCookie
  console.log('   Admin session cookie:', adminCookie)

  // 3. Test GET /admin with sidebar layout
  const dashRes = await fetch(`${BASE_URL}/admin?tab=applications`, {
    headers: { Cookie: adminCookie },
  })
  console.log('3. GET /admin?tab=applications status:', dashRes.status, 'Final URL:', dashRes.url)
  const dashHtml = await dashRes.text()
  console.log('   Response snippet:', dashHtml.slice(0, 300))
  const hasSidebar = dashHtml.includes('id="admin-sidebar"')
  const hasAppTab = dashHtml.includes('Job Leads')
  console.log('   Sidebar present:', hasSidebar, '| Job Leads nav present:', hasAppTab)
  if (!hasSidebar || !hasAppTab) throw new Error('Admin dashboard layout missing sidebar or leads')

  // Extract dashboard CSRF token for API calls
  const dashCsrfMatch = dashHtml.match(/meta\s+name="csrf-token"\s+content="([^"]+)"/)
  const adminCsrfToken = dashCsrfMatch ? dashCsrfMatch[1] : ''

  // 4. Test Career Form Submission with Multer 5MB PDF Upload
  console.log('4. Testing Career Application with PDF upload...')
  // Create a valid dummy PDF buffer (%PDF-1.4 header)
  const dummyPdfContent = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Test Resume) >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF')
  
  const formData = new FormData()
  formData.append('name', 'Sarah Connor')
  formData.append('email', 'sarah.connor@example.com')
  formData.append('phone', '+61 3 9876 5432')
  formData.append('area', 'calibration')
  formData.append('role', 'Senior Metrology Specialist')
  formData.append('message', 'Extensive experience with temperature and pressure calibration standards.')
  formData.append('consent', 'on')
  formData.append('cf-turnstile-response', 'XXXX.DUMMY.TOKEN.XXXX')
  formData.append('cv', new Blob([dummyPdfContent], { type: 'application/pdf' }), 'sarah-connor-resume.pdf')

  const careerPostRes = await fetch(`${BASE_URL}/careers`, {
    method: 'POST',
    body: formData,
  })
  console.log('   POST /careers status:', careerPostRes.status)
  const careerText = await careerPostRes.text()
  if (careerPostRes.status !== 200 || !careerText.includes('Enquiry sent')) {
    console.error('Career submit output:', careerText.slice(0, 400))
    throw new Error('Career application submission failed')
  }
  console.log('   Career application successfully submitted and recorded!')

  // 5. Verify the new lead appears in GET /admin?tab=applications
  const dashAfterRes = await fetch(`${BASE_URL}/admin?tab=applications`, {
    headers: { Cookie: adminCookie },
  })
  const dashAfterHtml = await dashAfterRes.text()
  const leadPresent = dashAfterHtml.includes('Sarah Connor')
  console.log('5. Lead visible in Admin Dashboard:', leadPresent ? 'YES' : 'NO')
  if (!leadPresent) throw new Error('Lead not found in dashboard')

  // Extract app ID from dashboard HTML
  const appIdMatch = dashAfterHtml.match(/data-app-status="(\d+)"/)
  const appId = appIdMatch ? appIdMatch[1] : null
  console.log('   Found Application ID:', appId)
  if (!appId) throw new Error('Could not find application ID in HTML')

  // 6. Test downloading the resume via /admin/api/applications/:id/resume
  const resumeRes = await fetch(`${BASE_URL}/admin/api/applications/${appId}/resume`, {
    headers: { Cookie: adminCookie },
  })
  console.log('6. GET /admin/api/applications/:id/resume status:', resumeRes.status)
  const resumeBuf = Buffer.from(await resumeRes.arrayBuffer())
  const isPdf = resumeBuf.subarray(0, 5).toString() === '%PDF-'
  console.log('   Downloaded resume valid PDF:', isPdf, 'Bytes:', resumeBuf.length)
  if (!isPdf) throw new Error('Downloaded resume is not valid PDF')

  // 7. Test PATCH status to 'shortlisted'
  const patchRes = await fetch(`${BASE_URL}/admin/api/applications/${appId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': adminCsrfToken,
      Cookie: adminCookie,
    },
    body: JSON.stringify({ status: 'shortlisted' }),
  })
  console.log('7. PATCH /admin/api/applications/:id/status response:', patchRes.status)
  const patchData = await patchRes.json()
  console.log('   Updated status response:', patchData)
  if (!patchData.success || patchData.status !== 'shortlisted') throw new Error('Failed to update status')

  // 8. Test DELETE application
  const deleteRes = await fetch(`${BASE_URL}/admin/api/applications/${appId}`, {
    method: 'DELETE',
    headers: {
      'X-CSRF-Token': adminCsrfToken,
      Cookie: adminCookie,
    },
  })
  console.log('8. DELETE /admin/api/applications/:id response:', deleteRes.status)
  const deleteData = await deleteRes.json()
  console.log('   Delete response:', deleteData)
  if (!deleteData.success) throw new Error('Failed to delete application')

  console.log('\nALL TESTS PASSED! Verification complete.')
}

runTests().catch((err) => {
  console.error('\nTest failed with error:', err)
  process.exit(1)
})
