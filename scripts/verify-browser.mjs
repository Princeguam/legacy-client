import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createServer } from 'vite'

// Test-only backend fixtures. Nothing here is imported by the frontend bundle.
const usersOnly = process.argv.includes('--users-only')
const uploadsOnly = process.argv.includes('--uploads-only')
const detailsOnly = process.argv.includes('--transaction-details-only')
const bankSettingsOnly = process.argv.includes('--bank-settings-only')
const memberAccessOnly = process.argv.includes('--member-access-only')
const overlaysOnly = process.argv.includes('--overlays-only')
const mobileControlsOnly = process.argv.includes('--mobile-controls-only')
const feedbackImagesOnly = process.argv.includes('--feedback-images-only')
const cooperativeOnly = process.argv.includes('--cooperative-only')
const legalOnly = process.argv.includes('--legal-only')
const root = fileURLToPath(new URL('../', import.meta.url))
const member = { id: 42, firstName: 'Test', middleName: null, lastName: 'Member', email: 'member@example.com', phoneNo: '+234 801 234 5678', dob: '1995-01-01T00:00:00Z', address: 'Account address', state: null, lga: null, gender: null, passport: '/brand/legacy-tree.png', role: 'User', isAdmin: false, isActive: true, isDeleted: false, created: '2025-06-12T10:00:00Z', updated: '2026-11-19T10:00:00Z' }
const administrator = { ...member, id: 1, lastName: 'Admin', email: 'admin@example.com', role: 'Admin' }
const directoryUsers = Array.from({ length: 12 }, (_, index) => ({ ...member, id: 42 + index, email: `member${index}@example.com`, lastName: `Member ${index}`, occupation: 'Engineer', address: null }))
const inactiveUser = { ...member, isActive: false, id: 77, email: 'inactive@example.com' }
const absentMember = { ...member, id: 78, lastName: 'Absent', email: 'absent@example.com' }
const laterMember = { ...member, id: 79, lastName: 'Later', email: 'later@example.com', created: '2026-11-21T10:00:00.000Z' }
const bankAccount = { id: 3, bankName: 'Test bank', accountName: 'Cooperative account', accountNumber: '0012345678', isActive: true }
const bankRows = Array.from({ length: 12 }, (_, index) => ({ ...bankAccount, id: index + 3, accountNumber: '00' + String(12345678 + index) }))
let profile = member
let adminDashboardBalance = '180000001'
const records = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, userId: 42, bankAccountId: 3, status: 'PENDING', type: 'DEPOSIT', amount: index ? 8000001 : '9223372036854775807', currency: 'NGN', note: `Payment ${index + 1}`, source: 'User', attachmentUrl: '/brand/legacy-tree.png', reviewedById: null, reviewedBy: null, reviewedAt: null, period: '2026-11-01T00:00:00Z', depositedAt: '2026-11-18T00:00:00Z', created: `2026-11-18T10:${String(30 - index).padStart(2, '0')}:00Z`, updated: '2026-11-19T10:00:00Z', depositedBy: member, bankAccount }))
const meetingRecords = Array.from({ length: 12 }, (_, index) => ({
  id: 701 + index, title: `Server meeting ${String(index + 1).padStart(2, '0')}`,
  heldAt: '2026-11-19T10:00:00.000Z', finializedAt: null, meetingUrl: 'https://meet.google.com/abc-defg-hij',
  attendance: index === 11 ? [] : [{ id: 900, status: 'Absent', joinedAt: null, joinCount: 0 }],
}))
const adminMeetingRecords = meetingRecords.slice(0, 4).map((meeting, index) => ({ ...meeting, title: `Admin meeting ${index + 1}` }))
const scheduledMeetings = meetingRecords.map(({ attendance, ...meeting }, index) => ({
  ...meeting, heldAt: index === 0 ? '2026-11-19T10:00:17.123Z' : meeting.heldAt,
  description: index === 0 ? 'Fresh meeting details.' : 'Cooperative meeting agenda', created: meeting.heldAt,
  count: { attendance: index === 0 ? 11 : index === 11 ? 0 : attendance.length },
}))
const meetingAttendance = Array.from({ length: 11 }, (_, index) => ({
  id: 910 + index, meetingId: 701, userId: 42 + index, status: index === 10 ? 'Excused' : 'Present',
  joinCount: index === 10 ? 0 : 1, joinedAt: index === 10 ? null : '2026-11-19T10:00:00.000Z',
  user: { id: 42 + index, fullName: `Attendance member ${index + 1}` },
}))
let mismatchedAttendance = true
let unscopedAttendanceFilter = true
const dueOption = { id: 18, name: 'Server annual dues', description: 'Annual cooperative dues', amount: '9007199254740993', dueDate: '2026-11-30T00:00:00.000Z', isActive: true }
const dueDefinitions = records.map((record, index) => ({
  ...dueOption, id: dueOption.id + index, name: index ? `Server dues ${index + 1}` : dueOption.name, created: record.created,
  payment: [{ ...record, type: 'DUES', status: index % 2 ? 'CONFIRMED' : 'PENDING', note: `Server dues receipt ${index + 1}` }],
}))
dueDefinitions[0].payment.push(
  { ...dueDefinitions[0].payment[0], id: 1008, amount: '8050', note: 'Second payment for annual dues' },
  { ...dueDefinitions[0].payment[0], id: 1009, userId: 77, status: 'REJECTED', note: 'Another member’s receipt' },
)
const inactiveDue = { ...dueOption, id: 60, name: 'Inactive server due', isActive: false, created: '2026-11-12T10:00:00Z', payment: [] }
const adminDuePayments = [
  { ...records[0], id: 301, duesTypeId: 18, type: 'DUES', status: 'CONFIRMED', amount: '9007199254740993', note: 'Earlier due payment' },
  { ...records[0], id: 302, duesTypeId: 18, type: 'DUES', amount: '700002', note: 'Ada dues receipt', userId: directoryUsers[1].id, depositedBy: { ...directoryUsers[1], firstName: 'Ada' } },
  { ...records[0], id: 303, duesTypeId: 18, type: 'DUES', amount: '899999', note: 'Tomi dues receipt', userId: directoryUsers[2].id, depositedBy: { ...directoryUsers[2], firstName: 'Tomi' } },
  ...Array.from({ length: 8 }, (_, index) => ({
    ...records[0], id: 308 + index, duesTypeId: 18, type: 'DUES', status: 'REJECTED', note: `Previous due payment ${index + 1}`,
  })),
]
const obligationLedger = [
  ...adminDuePayments,
  { ...records[0], id: 304, type: 'FINE_PAYMENT', status: 'CONFIRMED', amount: '1234500' },
  { ...records[0], id: 305, type: 'FINE_PAYMENT', amount: '200001' },
  { ...records[0], id: 306, type: 'FINE_PAYMENT', status: 'REJECTED' },
  { ...records[0], id: 307, note: 'DEPOSIT mentioning dues' },
]
const requests = []
const overlayNotifications = Array.from({ length: 12 }, (_, index) => ({
  id: 81 + index, userId: administrator.id, link: null, readAt: index === 0 || index === 11 ? null : '2026-11-21T10:00:00.000Z',
  created: new Date(Date.UTC(2026, 10, 19, 10, -index)).toISOString(), type: index === 0 ? 'Deposit' : index === 1 ? 'Dues' : 'General',
  title: index === 0 ? 'A Deposit has been Made' : index === 1 ? 'A Dues Payment has been Submitted' : `Account update ${index + 1}`,
  body: index === 0 ? 'A deposit has been submitted for review.' : index === 1 ? 'A dues payment has been submitted for review.'
    : 'The cooperative has posted an update for your account. You can return to this notice to review its details.',
}))
const hiddenReadNotifications = new Set()
const imageUploads = []
const feedbackRows = []
let pending, pendingUpload, failRead = false, failTransactionStats = false
const reply = (res, data, status = 200, message = 'Please retry this request.') => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(status === 200 ? { success: true, message: 'Request Successful', data } : { success: false, message, errorCode: 1020 })) }
const directory = await mkdtemp('/tmp/legacy-browser-')
const server = await createServer({ root, cacheDir: `${directory}/vite-cache`, configFile: false, envDir: false, resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } }, define: { 'import.meta.env.VITE_API_ENV': JSON.stringify('dev'), 'import.meta.env.VITE_API_DEV_URL': JSON.stringify('/api') }, server: { host: '127.0.0.1', port: 0, hmr: false, ws: false }, plugins: [react(), tailwindcss(), { name: 'browser-test-backend', configureServer(server) {
  server.middlewares.use((req, res, next) => {
    if (req.url === '/receipt-preview-test.pdf') { res.writeHead(200, { 'Content-Type': 'application/pdf' }); res.end('%PDF-1.4\n%%EOF'); return }
    if (!req.url.startsWith('/api/')) return next()
    const url = new URL(req.url, 'http://test.local')
    requests.push({ path: url.pathname, method: req.method, query: Object.fromEntries(url.searchParams) })
    if (cooperativeOnly && url.pathname === '/api/auth/login' && req.method === 'POST') {
      req.on('end', () => { pending = { res, path: url.pathname, method: req.method } })
      req.resume()
      return
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/feedback/all') {
      const rows=[...feedbackRows].sort((a,b)=>b.created.localeCompare(a.created));const page=Number(url.searchParams.get('page')||1);const count=Number(url.searchParams.get('count')||10);const pageData=rows.slice((page-1)*count,page*count);return reply(res,{page,count:pageData.length,totalItems:rows.length,totalPages:Math.ceil(rows.length/count),pageData})
    }
    if (req.method === 'GET' && /^\/api\/admin\/feedback\/\d+$/.test(url.pathname)) {const row=feedbackRows.find(r=>r.id===Number(url.pathname.split('/').at(-1)));return row?reply(res,row):reply(res,null,404)}
    if (req.method === 'GET' && url.pathname === '/api/profile') return reply(res, profile)
    if (url.pathname === '/api/util/upload') {
      const chunks = []
      req.on('data', chunk => chunks.push(chunk))
      req.on('end', async () => {
        const contentType = req.headers['content-type']
        const form = await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': contentType } }).formData()
        const file = form.get('files')
        const uploaded = { fileUrl: 'https://uploads.test/' + file.name, bucket: 'test-bucket', key: 'uploads/' + file.name, mimeType: file.type, originalName: file.name }
        if (feedbackImagesOnly) imageUploads.push({ res, file, fields: [...form.keys()], contentType, uploaded })
        else if (uploadsOnly) pendingUpload = { res, file, fields: [...form.keys()], contentType, uploaded }
        else reply(res, [uploaded])
      })
      return
    }
    if (url.pathname === '/api/notification/all' && req.method === 'GET') {
      const rows = req.headers.authorization === 'Bearer overlays-admin' ? overlayNotifications.filter(item => !hiddenReadNotifications.has(item.id)) : []
      const filtered = url.searchParams.get('unRead') === 'true' ? rows.filter(item => !item.readAt) : rows
      const page = Number(url.searchParams.get('page')), size = Number(url.searchParams.get('count'))
      if (url.searchParams.get('all') === 'true') return reply(res, { page: 1, count: filtered.length, totalItems: filtered.length, totalPages: 1, pageData: filtered })
      const pageData = filtered.slice((page - 1) * size, page * size)
      return reply(res, { page, count: pageData.length, totalItems: filtered.length, totalPages: Math.ceil(filtered.length / size), pageData })
    }
    if (req.method === 'PUT' && req.headers.authorization === 'Bearer overlays-admin' && /^\/api\/notification\/\d+$/.test(url.pathname)) {
      const row = overlayNotifications.find(item => item.id === Number(url.pathname.split('/').at(-1)))
      if (!row || url.searchParams.get('isRead') !== 'true') return reply(res, null, 400)
      row.readAt = '2026-11-22T10:00:00.000Z'
      hiddenReadNotifications.add(row.id)
      return reply(res, null)
    }
    if (req.method === 'GET' && url.pathname === '/api/meeting/overview') {
      if (req.headers.authorization !== 'Bearer member-dashboard') return reply(res, null, 401)
      return reply(res, { meeting: { id: 701, title: 'Server active meeting', heldAt: '2026-11-19T10:00:00.000Z', meetingUrl: 'https://meet.google.com/abc-defg-hij' }, charge: { description: 'Unattributed charge' } })
    }
    if (req.method === 'GET' && url.pathname === '/api/admin/dashboard/meeting') {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      return reply(res, adminMeetingRecords)
    }
    if (url.pathname === '/api/admin/meeting/all' && req.method === 'GET') {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const { page, count, by, order, search, from, to } = Object.fromEntries(url.searchParams)
      if (url.searchParams.has('status')) return reply(res, null, 400, 'Meeting list does not take an attendance status.')
      const rows = scheduledMeetings.filter(meeting =>
        (!search || meeting.title.toLowerCase().includes(search.toLowerCase())) &&
        (!from || Date.parse(meeting.heldAt) >= Date.parse(from)) && (!to || Date.parse(meeting.heldAt) <= Date.parse(to)),
      ).sort((a, b) => a[by].localeCompare(b[by]) * (order === 'asc' ? 1 : -1))
      const pageData = rows.slice((Number(page) - 1) * Number(count), Number(page) * Number(count))
      res.setHeader('Cache-Control', 'private, max-age=60')
      return reply(res, { page: Number(page), count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / Number(count)), pageData })
    }
    const attendancePath = url.pathname.match(/^\/api\/admin\/meeting\/(\d+)\/attendance\/all$/)
    if (req.method === 'GET' && attendancePath) {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const { page, count, search, status, all } = Object.fromEntries(url.searchParams)
      const rows = meetingAttendance.filter(row => row.meetingId === Number(attendancePath[1]) &&
        (!search || row.user.fullName.toLowerCase().includes(search.toLowerCase())) && (!status || row.status === status))
      const pageRows = all === 'true' ? rows : rows.slice((Number(page) - 1) * Number(count), Number(page) * Number(count))
      let pageData
      if (mismatchedAttendance && pageRows.length) {
        pageData = pageRows
        pageData[0] = { ...pageRows[0], meetingId: 702, user: { ...pageRows[0].user, fullName: 'Unrelated attendance' } }
      } else {
        pageData = pageRows.map(({ id, status, joinedAt, joinCount, user }) => ({
          ...user, email: 'attendance@example.com', phoneNo: member.phoneNo,
          attendance: [{ id, status, joinedAt, joinCount }],
        }))
        if (status && unscopedAttendanceFilter && pageData.length) pageData[0].attendance = []
      }
      return reply(res, { page: all === 'true' ? 1 : Number(page), count: pageData.length, totalItems: rows.length, totalPages: all === 'true' ? 1 : Math.ceil(rows.length / Number(count)), pageData })
    }
    const finalizePath = /^\/api\/admin\/meeting\/\d+\/attendance\/finalize$/
    const adminMeetingDetail = url.pathname.match(/^\/api\/admin\/meeting\/(\d+)$/)
    if (req.method === 'GET' && adminMeetingDetail) {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const meeting = scheduledMeetings.find(record => record.id === Number(adminMeetingDetail[1]))
      res.setHeader('Cache-Control', 'private, max-age=60')
      return meeting ? reply(res, meeting) : reply(res, null, 404)
    }
    if ((url.pathname === '/api/admin/meeting' && req.method === 'POST') || (adminMeetingDetail && ['PUT', 'DELETE'].includes(req.method)) ||
        (finalizePath.test(url.pathname) && req.method === 'PUT')) {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      let body = ''
      req.on('data', chunk => { body += chunk })
      req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body: body ? JSON.parse(body) : undefined } })
      return
    }
    const adminDueReview = url.pathname.match(/^\/api\/admin\/dues\/(\d+)\/payment\/(\d+)$/)
    if (req.method === 'PUT' && adminDueReview) {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const payment = adminDuePayments.find(payment => payment.duesTypeId === Number(adminDueReview[1]) &&
        payment.id === Number(adminDueReview[2]) && payment.status === 'PENDING')
      if (!payment) return reply(res, null, 404)
      let body = ''
      req.on('data', chunk => { body += chunk })
      req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body: JSON.parse(body) } })
      return
    }
    const adminDuePath = url.pathname.match(/^\/api\/admin\/dues\/(\d+)(\/payments)?$/)
    if (req.method === 'GET' && adminDuePath) {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const id = Number(adminDuePath[1])
      const due = [...dueDefinitions, inactiveDue].find(due => due.id === id)
      if (!due) return reply(res, null, 404)
      if (!adminDuePath[2]) {
        const { payment: _payment, ...details } = due
        return reply(res, { ...details, description: 'Fresh due details from the server.' })
      }
      const status = url.searchParams.get('status')
      const rows = adminDuePayments.filter(payment => payment.duesTypeId === id && (!status || payment.status === status))
      const page = Number(url.searchParams.get('page')), count = Number(url.searchParams.get('count'))
      const pageData = rows.slice((page - 1) * count, page * count).map(({ duesTypeId: _duesTypeId, ...payment }) => payment)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / count), pageData })
    }
    if (url.pathname === '/api/admin/dues') {
      if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      if (req.method === 'POST') {
        let body = ''
        req.on('data', chunk => { body += chunk })
        req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body: JSON.parse(body) } })
        return
      }
      const active = url.searchParams.get('isActive') === 'true'
      const search = url.searchParams.get('search')?.toLowerCase() ?? ''
      const by = url.searchParams.get('by'), direction = url.searchParams.get('order') === 'asc' ? 1 : -1
      const rows = [...dueDefinitions, inactiveDue].filter(due => due.isActive === active &&
        [due.name, due.description].some(field => field?.toLowerCase().includes(search)))
      rows.sort((a, b) => a[by].localeCompare(b[by]) * direction)
      const page = Number(url.searchParams.get('page')), size = Number(url.searchParams.get('count'))
      const pageData = rows.slice((page - 1) * size, page * size).map(({ payment: _payment, ...due }) => due)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / size), pageData })
    }
    if (['/api/due/all', '/api/util/dues', '/api/due'].includes(url.pathname)) {
      if (req.headers.authorization !== 'Bearer member-dashboard') return reply(res, null, 401)
      if (req.method === 'GET' && url.pathname === '/api/util/dues') {
        return reply(res, dueDefinitions.filter(due => due.isActive).map(({ payment: _payment, ...due }) => due))
      }
      if (req.method === 'GET' && url.pathname === '/api/due/all') {
        const status = url.searchParams.get('status'), term = url.searchParams.get('search')?.toLowerCase() ?? ''
        const from = url.searchParams.get('from'), to = url.searchParams.get('to')
        const by = url.searchParams.get('by'), direction = url.searchParams.get('order') === 'asc' ? 1 : -1
        const rows = dueDefinitions.filter(due => due.isActive && (!status || due.payment.some(payment => payment.status === status)) &&
          (!from || Date.parse(due.dueDate) >= Date.parse(from)) && (!to || Date.parse(due.dueDate) <= Date.parse(to)) &&
          [due.name, due.description, ...due.payment.flatMap(payment => [payment.note, payment.status])].some(field => field?.toLowerCase().includes(term)))
        rows.sort((a, b) => a[by].localeCompare(b[by]) * direction)
        const page = Number(url.searchParams.get('page')), size = Number(url.searchParams.get('count'))
        const pageData = rows.slice((page - 1) * size, page * size)
        return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / size), pageData })
      }
      if (req.method === 'POST' && url.pathname === '/api/due') {
        let body = ''
        req.on('data', chunk => { body += chunk })
        req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body: JSON.parse(body) } })
        return
      }
    }
    if (req.method === 'POST' && /^\/api\/meeting\/\d+$/.test(url.pathname)) {
      const account = req.headers.authorization === 'Bearer admin-transaction-scope' ? administrator
        : req.headers.authorization === 'Bearer member-dashboard' ? member : null
      if (!account) return reply(res, null, 401)
      let body = ''
      req.on('data', chunk => { body += chunk })
      req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body, userId: account.id } })
      return
    }
    if (req.method === 'GET' && /^\/api\/meeting\/(?:all|\d+)$/.test(url.pathname)) {
      if (req.headers.authorization !== 'Bearer member-dashboard') return reply(res, null, 401)
      if (url.pathname !== '/api/meeting/all') {
        const record = meetingRecords.find(meeting => meeting.id === Number(url.pathname.split('/').at(-1)))
        res.setHeader('Cache-Control', 'private, max-age=60')
        return record ? reply(res, { ...record, title: `${record.title} details`, count: { attendance: record.attendance.length } }) : reply(res, null, 404)
      }
      const search = url.searchParams.get('search')?.toLowerCase() ?? ''
      const from = url.searchParams.get('from'), to = url.searchParams.get('to')
      const rows = meetingRecords.filter(meeting => meeting.title.toLowerCase().includes(search) &&
        (!from || Date.parse(meeting.heldAt) >= Date.parse(from)) && (!to || Date.parse(meeting.heldAt) <= Date.parse(to)))
      const page = Number(url.searchParams.get('page')), size = Number(url.searchParams.get('count'))
      const pageData = rows.slice((page - 1) * size, page * size)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / size), pageData })
    }
    if (['/api/dashboard/stats', '/api/admin/dashboard/stats'].includes(url.pathname)) {
      const period = url.searchParams.get('period')
      if (period !== null && !/^\d{4}$/.test(period)) return reply(res, null, 400, 'Expected a four-digit reporting year.')
      if (url.pathname.startsWith('/api/admin/')) {
        if (req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
        return reply(res, { total: '825100009', stats: { confirmed: '760000001', pending: 1810001, remaining: -660000001, target: 100000000 } })
      }
      if (req.headers.authorization === 'Bearer admin-transaction-scope') {
        return reply(res, { total: adminDashboardBalance, stats: { confirmed: 92000001, pending: 600002, remaining: 7999999, target: 100000000 } })
      }
      const isCurrentYear = period === String(new Date().getUTCFullYear())
      const confirmed = period === null ? '9007199262740994' : (isCurrentYear ? '9007199254740993' : 8000001)
      const target = isCurrentYear ? 6000000 : '16000002'
      const remaining = period === null ? null : -50
      return reply(res, { total: '9007199263740994', stats: { confirmed, pending: 1000000, remaining, target } })
    }
    if (['/api/dashboard/graph', '/api/admin/dashboard/graph'].includes(url.pathname)) {
      const system = url.pathname.startsWith('/api/admin/')
      if (system && req.headers.authorization !== 'Bearer admin-transaction-scope') return reply(res, null, 403)
      const now = new Date()
      const year = Number(url.searchParams.get('year')), months = Number(url.searchParams.get('month'))
      const end = year === now.getUTCFullYear() ? now.getUTCMonth() + 1 : 12
      const start = Math.max(1, end - months + 1)
      const period = Array.from({ length: end - start + 1 }, (_, i) => `${year}-${String(start + i).padStart(2, '0')}`)
      const yearTotal = system ? '760000001' : req.headers.authorization === 'Bearer admin-transaction-scope' ? '92000001'
        : year === now.getUTCFullYear() ? '9007199254740993' : '8000001'
      const data = period.map(month => month.endsWith('-01') ? yearTotal : 0)
      return reply(res, { year, months, from: period[0], to: period.at(-1), currency: 'NGN', unit: 'kobo', period,
        series: [{ key: 'deposits', name: 'Confirmed deposits', data }], summary: { periodTotal: start === 1 ? yearTotal : 0, yearTotal } })
    }
    if (url.pathname === '/api/bank/no') return reply(res, bankRows.filter(bank => bank.isActive))
    if (url.pathname === '/api/admin/user/no') return reply(res, directoryUsers.map(user => ({ id: user.id, fullName: user.firstName + ' ' + user.lastName, email: user.email, phoneNo: user.phoneNo })))
    if (url.pathname === '/api/admin/bank/all') {
      if (failRead) { failRead = false; return reply(res, null, 503) }
      const rows = bankRows.filter(bank => bank.isActive === (url.searchParams.get('isActive') === 'true'))
      const page = Number(url.searchParams.get('page') || 1), count = Number(url.searchParams.get('count') || 10), pageData = rows.slice((page - 1) * count, page * count)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / count), pageData })
    }
    if (url.pathname === '/api/admin/user/all') {
      if (failRead) { failRead = false; return reply(res, null, 503) }
      if (url.searchParams.get('all') === 'true') {
        if (req.headers.authorization !== 'Bearer admin-transaction-scope' || url.searchParams.get('isActive') !== 'true') return reply(res, null, 403)
        const pageData = [...directoryUsers, administrator, absentMember, laterMember]
        return reply(res, { page: 1, count: pageData.length, totalItems: pageData.length, totalPages: 1, pageData })
      }
      let rows = url.searchParams.get('isActive') === 'false' ? [inactiveUser] : [...directoryUsers]
      const search = url.searchParams.get('search')?.toLowerCase()
      if (search) rows = rows.filter(user => `${user.firstName} ${user.lastName} ${user.email} ${user.phoneNo}`.toLowerCase().includes(search))
      const by = url.searchParams.get('by'), direction = url.searchParams.get('order') === 'asc' ? 1 : -1
      rows.sort((a, b) => (by === 'fullName' ? `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`) : a[by || 'created'].localeCompare(b[by || 'created'])) * direction)
      const page = Number(url.searchParams.get('page') || 1), count = Number(url.searchParams.get('count') || 10), pageData = rows.slice((page - 1) * count, page * count)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / count), pageData })
    }
    if (req.method === 'GET' && /^\/api\/admin\/user\/\d+$/.test(url.pathname)) {
      const user = [...directoryUsers, inactiveUser, administrator].find(user => user.id === Number(url.pathname.split('/').at(-1)))
      return user ? reply(res, user) : reply(res, null, 404)
    }
    if (req.method === 'GET' && ['/api/transaction/stats', '/api/admin/transaction/stats'].includes(url.pathname)) {
      if (failTransactionStats) { failTransactionStats = false; return reply(res, null, 503, 'Transaction totals are temporarily unavailable.') }
      const period = url.searchParams.get('period')
      if (period !== null && !/^\d{4}$/.test(period)) return reply(res, null, 400)
      if (url.pathname === '/api/admin/transaction/stats') {
        const confirmed = records[0].status === 'CONFIRMED' ? records[0].amount : period ? 42000001 : '9007199254741001'
        const target = 48000000
        return reply(res, { total: confirmed, stats: {
          confirmed, target, pending: 880006, remaining: String(BigInt(target) - BigInt(confirmed)),
        } })
      }
      return reply(res, period
        ? { total: 8400001, stats: { confirmed: 8400001, pending: 120002, remaining: 1600002, target: 10000003 } }
        : { total: '9007199254740993', stats: { confirmed: '9007199254740993', pending: 780005, remaining: null, target: 30000009 } })
    }
    if (url.pathname.endsWith('/transaction/all')) {
      if (failRead) { failRead = false; return reply(res, null, 503) }
      let rows = [...records]
      if (url.pathname === '/api/transaction/all' && req.headers.authorization === 'Bearer admin-transaction-scope') {
        rows = rows.filter(row => row.userId === administrator.id)
      }
      if (url.pathname === '/api/transaction/all' && req.headers.authorization === 'Bearer member-dashboard') {
        rows = rows.filter(row => row.userId === member.id)
      }
      const selectedUser = url.pathname.match(/^\/api\/admin\/user\/(\d+)\/transaction\/all$/)
      if (selectedUser) rows = rows.filter(row => row.userId === Number(selectedUser[1]))
      const statuses = url.searchParams.get('status')?.split(',')
      if (url.pathname === '/api/admin/transaction/all' && url.searchParams.get('all') === 'true') {
        const search = url.searchParams.get('search')?.toLowerCase() ?? ''
        const pageData = obligationLedger.filter(row => (!statuses || statuses.includes(row.status)) &&
          (row.type.toLowerCase().includes(search) || row.note.toLowerCase().includes(search)))
        return reply(res, { page: 1, count: pageData.length, totalItems: pageData.length, totalPages: 1, pageData })
      }
      if (statuses) rows = rows.filter(row => statuses.includes(row.status))
      if (url.searchParams.get('search')) rows = rows.filter(row => row.note.toLowerCase().includes(url.searchParams.get('search').toLowerCase()))
      if (url.searchParams.get('from')) rows = rows.filter(row => row.period.slice(0, 10) >= url.searchParams.get('from'))
      if (url.searchParams.get('to')) rows = rows.filter(row => row.period.slice(0, 10) <= url.searchParams.get('to'))
      const by = url.searchParams.get('by') || 'created', direction = url.searchParams.get('order') === 'asc' ? 1 : -1
      rows.sort((a, b) => a[by].localeCompare(b[by]) * direction)
      const page = Number(url.searchParams.get('page') || 1), pageData = rows.slice((page - 1) * 10, page * 10)
      return reply(res, { page, count: pageData.length, totalItems: rows.length, totalPages: Math.ceil(rows.length / 10), pageData })
    }
    if (req.method === 'GET' && /^\/api\/(admin\/user\/\d+\/|admin\/)?transaction\/\d+$/.test(url.pathname)) {
      const selectedUser = url.pathname.match(/^\/api\/admin\/user\/(\d+)\//)
      const record = [...records, ...adminDuePayments].find(row => row.id === Number(url.pathname.split('/').at(-1)) && (!selectedUser || row.userId === Number(selectedUser[1])))
      return record ? reply(res, { ...record, note: `${record.note} — fresh server details` }) : reply(res, null, 404)
    }
    if (['POST', 'PUT'].includes(req.method) && (url.pathname === '/api/feedback' || url.pathname === '/api/setting/password' || url.pathname === '/api/admin/bank' || /^\/api\/admin\/bank\/\d+$/.test(url.pathname) || url.pathname === '/api/profile' || url.pathname === '/api/admin/user' || /^\/api\/admin\/user\/\d+\/(deactivate|admin)$/.test(url.pathname) || url.pathname === '/api/transaction' || url.pathname.startsWith('/api/admin/transaction') || /^\/api\/admin\/user\/\d+\/transaction\/\d+$/.test(url.pathname))) {
      let body = ''
      req.on('data', chunk => { body += chunk })
      req.on('end', () => { pending = { res, path: url.pathname, method: req.method, body: JSON.parse(body) } })
      return
    }
    reply(res, null, 404)
  })
} }] })
await server.listen()
const origin = `http://127.0.0.1:${server.httpServer.address().port}`
const chrome = spawn(process.env.LEGACY_WEALTH_CHROME || '/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${directory}/chrome`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
let diagnostics = '', ws
let failureState = async () => ''
chrome.stderr.on('data', chunk => { diagnostics += chunk.toString() })
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
try {
  let port
  for (let i = 0; i < 300; i++) { try { port = (await readFile(`${directory}/chrome/DevToolsActivePort`, 'utf8')).split('\n')[0]; break } catch { await sleep(100) } }
  assert.ok(port, `Chrome startup failed: ${diagnostics.slice(-2000)}`)
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  let sequence = 0
  const calls = new Map()
  ws.addEventListener('message', event => { const data = JSON.parse(event.data), call = calls.get(data.id); if (call) { calls.delete(data.id); data.error ? call.reject(new Error(JSON.stringify(data.error))) : call.resolve(data.result) } })
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; calls.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) })
  const evaluate = async expression => { const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails)); return result.result.value }
  failureState = () => evaluate(`JSON.stringify({path:location.pathname,search:location.search,active:document.activeElement?.outerHTML.slice(0,600),dates:[...document.querySelectorAll('input[type=date]')].map(e=>({value:e.value,label:e.labels[0]?.textContent})),dialogs:[...document.querySelectorAll('dialog[open]')].map(dialog=>dialog.textContent),alerts:[...document.querySelectorAll('#product-main [role="alert"]')].map(alert=>alert.textContent)})`)
  const until = async (expression, message) => { for (let i = 0; i < 150; i++) { if (await evaluate(`Boolean(${expression})`)) return; await sleep(100) } throw new Error(message) }
  const settle = () => evaluate(`Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations !== Infinity).map(a=>a.finished.catch(()=>{}))).then(()=>true)`)
  const click = async (text, modal = false) => {
    await settle()
    const point = await evaluate(`(()=>{const top=[...document.querySelectorAll('dialog[open]')].at(-1),root=${modal}?top:document;const b=[...root.querySelectorAll('button')].find(b=>b.getClientRects().length&&b.textContent.trim()===${JSON.stringify(text)}&&(!${modal}||b.closest('dialog')===top));if(!b)throw Error('Missing visible button');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`)
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 }); await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 })
  }
  const key = async (name, modifiers = 0) => { for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: name, code: name, modifiers, windowsVirtualKeyCode: name === 'Tab' ? 9 : name === 'Enter' ? 13 : 27, ...(name === 'Enter' && type === 'keyDown' ? { text: '\r', unmodifiedText: '\r' } : {}) }) }
  const close = async () => { await key('Escape'); await until(`!document.querySelector('dialog[open]')`, 'Dialog must close.') }
  const fill = async (selector, value) => {
    await until(`!!document.querySelector(${JSON.stringify(selector)})&&!document.querySelector(${JSON.stringify(selector)}).disabled`, 'Field must be ready: ' + selector)
    return evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`)
  }
  const fillLabel = async (label, value) => { const id = await evaluate(`[...document.querySelectorAll('dialog[open] label')].find(l=>l.textContent===${JSON.stringify(label)}).htmlFor`); await fill(`[id=${JSON.stringify(id)}]`, value) }
  const navigate = async (path, condition) => { await cdp('Page.navigate', { url: origin + path }); await until(condition, `Page failed: ${path}`); await settle() }
  const mutationReady = async () => { for (let i = 0; i < 150 && !pending; i++) await sleep(100); assert.ok(pending, 'Expected transaction mutation.') }
  const layout = async label => {
    const result = await evaluate(`(()=>{const d=[...document.querySelectorAll('dialog[open]')].at(-1),b=d?.querySelector('.dialog-body'),f=d?.querySelector('.dialog-footer');return{overflow:document.documentElement.scrollWidth-innerWidth,body:b?b.scrollWidth-b.clientWidth:0,footer:f?.getBoundingClientRect().bottom,height:innerHeight}})()`)
    assert.ok(result.overflow <= 1 && result.body <= 1 && (result.footer === undefined || result.footer <= result.height + 1), `${label}: ${JSON.stringify(result)}`)
  }
  const screenshot = async name => { await settle(); const result = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(`/tmp/legacy-${name}.png`, Buffer.from(result.data, 'base64')) }
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable'); await cdp('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*'] })
  if (legalOnly) {
    const heading = title => `document.querySelector('#legal-title')?.textContent === ${JSON.stringify(title)}`
    const beforeLegal = requests.length
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/login', `document.querySelector('.auth-footer [href="/privacy"]')`)
    assert.ok(await evaluate(`!!document.querySelector('.auth-footer [href="/terms"]')`))
    await evaluate(`document.querySelector('.auth-footer [href="/privacy"]').focus()`)
    await key('Enter')
    await until(heading('Privacy Policy'), 'Sign-in must link to the public privacy page.')
    assert.equal(await evaluate(`document.querySelector('.legal-header button.ui-button-primary')?.textContent`), 'Sign in')
    assert.ok(await evaluate(`document.title.startsWith('Privacy Policy') && document.querySelector('#legal-main').textContent.includes('https://www.googleapis.com/auth/calendar')`))
    assert.ok(await evaluate(`!!document.querySelector('#legal-main [href$="#limited-use"]')`))
    await layout('Privacy policy desktop')
    await screenshot('privacy-policy-desktop')
    await evaluate(`document.querySelector('.legal-footer [href="/terms"]').focus()`)
    await key('Enter')
    await until(heading('Terms of Service'), 'The legal pages must link to each other.')
    assert.ok(await evaluate(`document.querySelector('#legal-main').textContent.includes('Federal Republic of Nigeria')`))
    await evaluate(`document.querySelector('.legal-header button.ui-button-primary').focus()`)
    await key('Enter')
    await until(`location.pathname === '/login' && document.querySelector('#login-main')`, 'The Sign in button must open the login page.')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false })
    await navigate('/terms', heading('Terms of Service'))
    await key('Tab')
    assert.equal(await evaluate('document.activeElement.getAttribute("href")'), '#legal-main')
    await key('Enter')
    await until(`document.activeElement.id === 'legal-main'`, 'The skip link must focus the document.')
    await layout('Terms 320px')
    await evaluate(`document.documentElement.style.fontSize = '200%'`)
    await layout('Terms 200% text')
    await navigate('/privacy#google-limited-use', heading('Privacy Policy'))
    await until(`document.getElementById('google-limited-use').getBoundingClientRect().top < 160`, 'A direct policy section link must scroll to its target.')
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Privacy policy accessibility mode')
    }
    assert.equal(requests.length, beforeLegal, 'Public legal pages must make no backend requests.')
    console.log('Public legal pages passed direct-route, sign-in link, keyboard, section link, 320px, 200% text and media checks.')
  }
  if (cooperativeOnly) {
    const spinnerTurns = selector => evaluate(`(async()=> {
      const spinner = document.querySelector(${JSON.stringify(selector)})
      if (!spinner) return false
      const initial = getComputedStyle(spinner).transform
      await new Promise(resolve => setTimeout(resolve, 150))
      return initial !== getComputedStyle(spinner).transform
    })()`)
    const signInSpinner = '.login-submit[aria-busy="true"] .busy-glyph'
    await navigate('/login', `document.querySelector('.login-submit')`)
    await fill('#login-email', 'member@example.com')
    await fill('#login-password', 'test-password')
    await click('Sign in')
    await mutationReady()
    assert.equal(pending.path, '/api/auth/login')
    assert.ok(await spinnerTurns(signInSpinner), 'The sign-in spinner must rotate while the request is pending.')
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    assert.equal(await evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(signInSpinner)})).animationName`), 'none')
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    reply(pending.res, null, 401, 'Test sign-in refused.')
    pending = undefined
    await until(`!document.querySelector('.login-submit[aria-busy="true"]')`, 'Sign-in must exit the busy state after the response.')
    const before = requests.length
    const memberCooperative = '/preview/user/cooperative'
    const adminCooperative = '/preview/admin/cooperative'
    const go = (href) => evaluate(`document.querySelector('a[href=' + ${JSON.stringify(JSON.stringify(href))} + ']').click()`)
    const heading = (value) => until(`document.querySelector('#product-main h1')?.textContent === ${JSON.stringify(value)}`, 'Expected heading ' + value)
    const detachedCards = `(()=>{const [first,second]=document.querySelectorAll('.cooperative-record-list > li > [data-slot=card]');return first && second && second.getBoundingClientRect().top > first.getBoundingClientRect().bottom})()`
    const receipt = directory + '/cooperative-receipt.pdf'
    await writeFile(receipt, '%PDF-1.4\n%%EOF')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/preview/user/home', `document.querySelector('.wealth-card')?.textContent.includes('Total balance unavailable.')`)
    assert.ok(await evaluate(`!document.querySelector('.wealth-value, .contribution-chart, .transactions-table, .progress-bar')`))
    assert.ok(await evaluate(`(()=>{const [a,b]=document.querySelector('.dashboard-balance-grid').children;return a.offsetWidth===b.offsetWidth&&a.offsetHeight===b.offsetHeight})()`), 'The adjacent member summary cards must have the same dimensions.')
    await layout('Member Home preview desktop')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false })
    await layout('Member Home preview 320px')
    await go(memberCooperative)
    await heading('Cooperative')
    assert.ok(await evaluate(`!document.querySelector('#product-main time, #product-main .financial')`))
    await layout('Cooperative preview 320px')
    await evaluate(`document.querySelector('.notification-button').click()`)
    await until(`document.querySelector('.notification-popover:popover-open')?.textContent.includes('No account notifications in this preview.')`, 'The preview bell must show an empty inbox.')
    assert.equal(await evaluate(`document.querySelectorAll('.notification-popover a').length`), 1)
    await key('Escape')
    await until(`!document.querySelector('.notification-popover:popover-open')`, 'Escape must dismiss the notification preview.')
    await go(memberCooperative + '/meetings')
    await heading('Meetings')
    assert.ok(await evaluate(`document.querySelector('#product-main .empty-state h2')?.textContent === 'No meetings yet' && !document.querySelector('#product-main .pagination, #product-main time')`))
    await layout('Member meetings preview 320px')
    await go(memberCooperative + '/dues-charges')
    await heading('Dues & charges')
    assert.ok(await evaluate(`document.querySelector('#product-main .empty-state')?.textContent.includes('Sign in to view published dues.')`))
    await go(memberCooperative + '/dues-charges?view=charges')
    await until(`document.querySelector('#product-main .empty-state')?.textContent.includes('Charge records are being prepared.')`, 'The member Charges tab must show its availability.')
    assert.ok(await evaluate(`!document.querySelector('#product-main .cooperative-record-list, #product-main .pagination, #product-main .page-actions')`))
    await layout('Member charges preview 320px')
    await go('/preview/user/portfolio')
    await heading('Portfolio')
    await go('/preview/user/portfolio/loans')
    await heading('Page under construction')
    await layout('Loan placeholder 320px')
    await navigate('/preview/admin/home', `document.querySelector('select[name=dashboardView]')?.value === 'system'`)
    await fill('select[name=dashboardView]', 'personal')
    await until(`document.querySelector('.wealth-card h2')?.textContent === 'Your total balance'`, 'The admin preview must allow switching to Personal.')
    assert.ok(await evaluate(`!document.querySelector('.wealth-value, .contribution-chart, .transactions-table') && !!document.querySelector('#product-main a[href="/preview/admin/transactions?view=personal"]')`))
    await layout('Admin Personal preview 320px')
    await go(adminCooperative)
    await heading('Cooperative')
    await go(adminCooperative + '/meetings')
    await heading('Meetings')
    assert.ok(await evaluate(`document.querySelector('#product-main').textContent.includes('No meetings yet') && !document.querySelector('#product-main .page-actions, #product-main .pagination')`))
    await go(adminCooperative + '/dues-charges')
    await heading('Dues & charges')
    assert.ok(await evaluate(`!document.querySelector('#product-main .page-actions, #product-main table')`))
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Dues preview accessibility media')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await evaluate(`for(const element of document.querySelectorAll('#product-main *')) { element.dataset.originalFont = getComputedStyle(element).fontSize }; for(const element of document.querySelectorAll('#product-main *')) element.style.fontSize = parseFloat(element.dataset.originalFont) * 2 + 'px'`)
    await layout('Dues preview 200% text')
    assert.equal(requests.length, before)

    const ownPayment = { ...records[0], id: 333, userId: administrator.id, depositedBy: administrator, note: 'Administrator’s own due', type: 'DUES' }
    records.push(ownPayment)
    const adminSession = { user: administrator, accessToken: 'admin-transaction-scope', refreshToken: 'test-refresh', expiresAt: Date.now() + 3600000 }
    const adminSeed = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(adminSession))})` })).identifier
    const adminYear = String(new Date().getUTCFullYear())
    const beforeDefaultSystem = requests.length
    await navigate('/admin/home', `document.querySelector('select[name=dashboardView]')?.value === 'system' && document.querySelector('.wealth-value')?.textContent.includes('8,251,000.09') && document.querySelector('#product-main').textContent.includes('Admin meeting 1')`)
    assert.ok(!requests.slice(beforeDefaultSystem).some(request => request.path.startsWith('/api/dashboard/')))
    assert.ok(requests.slice(beforeDefaultSystem).some(request => request.path === '/api/admin/dashboard/meeting'))
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Admin meeting 4')`))
    const beforeAdminHome = requests.length
    await fill('select[name=dashboardView]', 'personal')
    await until(`document.querySelector('.wealth-value')?.textContent.includes('1,800,000.01') && document.querySelector('.contribution-chart') && document.querySelector('.transactions-table tbody')?.textContent.includes('Administrator’s own due')`, 'Personal must load the administrator’s own data.')
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Admin meeting 1')`))
    assert.equal(await evaluate(`document.querySelector('select[name=dashboardView]').value`), 'personal')
    assert.equal(await evaluate(`document.querySelector('select[name=reportingYear]').value`), adminYear)
    assert.ok(await evaluate(`document.querySelector('.dashboard-yearly-total dd').textContent.includes('920,000.01')`))
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Illustrative')`))
    const adminHomeRequests = requests.slice(beforeAdminHome)
    assert.ok(adminHomeRequests.some(request => request.path === '/api/dashboard/stats' && !Object.hasOwn(request.query, 'period')))
    assert.ok(adminHomeRequests.some(request => request.path === '/api/dashboard/stats' && request.query.period === adminYear))
    assert.ok(adminHomeRequests.some(request => request.path === '/api/dashboard/graph' && request.query.year === adminYear))
    assert.ok(adminHomeRequests.some(request => request.path === '/api/transaction/all'))
    assert.ok(!adminHomeRequests.some(request => request.path.startsWith('/api/admin/dashboard/') || request.path === '/api/admin/transaction/all'))
    await layout('Connected Admin Personal Home 320px')
    const beforeSystem = requests.length
    await fill('select[name=dashboardView]', 'system')
    await until(`document.querySelector('#product-main h1')?.textContent === 'Cooperative overview' && document.querySelector('.wealth-value')?.textContent.includes('8,251,000.09') && document.querySelector('.dashboard-yearly-total dd')?.textContent.includes('7,600,000.01') && document.querySelector('.transactions-table tbody')?.textContent.includes('Payment 1') && document.querySelector('.contribution-chart')`, 'System-wide must show its own balance, stats, chart and cooperative transactions.')
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Illustrative')`))
    const systemHomeRequests = requests.slice(beforeSystem)
    assert.ok(systemHomeRequests.some(request => request.path === '/api/admin/dashboard/stats' && !Object.hasOwn(request.query, 'period')))
    assert.ok(systemHomeRequests.some(request => request.path === '/api/admin/dashboard/stats' && request.query.period === adminYear))
    assert.ok(systemHomeRequests.some(request => request.path === '/api/admin/dashboard/graph' && request.query.year === adminYear && request.query.month === '12'))
    assert.ok(systemHomeRequests.some(request => request.path === '/api/admin/transaction/all'))
    await layout('Connected Admin System-wide Home 320px')
    await click('3M')
    await until(`document.querySelector('button[aria-pressed="true"]')?.textContent === '3M' && document.querySelector('.contribution-chart')`, 'Changing the graph range must load the system-wide chart.')
    assert.ok(requests.slice(beforeSystem).some(request => request.path === '/api/admin/dashboard/graph' && request.query.month === '3'))
    assert.ok(!requests.slice(beforeSystem).some(request => request.path.startsWith('/api/dashboard/') || request.path === '/api/transaction/all'))
    adminDashboardBalance = null
    const beforeReturnToPersonal = requests.length
    await fill('select[name=dashboardView]', 'personal')
    await until(`document.querySelector('.wealth-card')?.textContent.includes('Total balance unavailable.') && document.querySelector('.dashboard-yearly-total dd')?.textContent.includes('920,000.01')`, 'A null balance must leave personal annual statistics available.')
    assert.equal(await evaluate(`document.querySelector('select[name=reportingYear]').value`), adminYear)
    assert.ok(!requests.slice(beforeReturnToPersonal).some(request => request.path.startsWith('/api/admin/dashboard/') || request.path === '/api/admin/transaction/all'))
    const transactions = '/admin/transactions'
    await navigate(transactions + '?status=PENDING&page=2', `document.querySelector('.transaction-history tbody tr')`)
    await fill('select[name=transactionView]', 'personal')
    await until(`document.querySelector('.transaction-history tbody')?.textContent.includes('Administrator’s own due')`, 'Personal must show only the administrator’s own payments.')
    assert.equal(await evaluate(`location.search`), '?view=personal')
    assert.equal(await evaluate(`document.querySelectorAll('.transaction-history tbody tr').length`), 1)
    assert.ok(await evaluate(`document.querySelector('.transaction-history tbody').textContent.includes('Dues')`))
    assert.equal(await evaluate(`!!document.querySelector('#product-main a[href="/admin/transactions/new"]')`), false)
    const personalRequest = requests.findLast(request => request.path === '/api/transaction/all')
    assert.deepEqual(personalRequest.query, { page: '1', count: '10', by: 'created', order: 'desc' })
    await click('View')
    await until(`document.querySelector('dialog[open]')?.textContent.includes('fresh server details')`, 'Personal details must load.')
    assert.ok(requests.some(request => request.path === '/api/transaction/333'))
    assert.equal(await evaluate(`!!document.querySelector('[data-transaction-status]')`), false)
    await layout('Personal admin transaction details 320px')
    await close()
    await fill('select[name=transactionView]', 'system')
    await until(`document.querySelectorAll('.transaction-history tbody tr').length === 10`, 'System-wide must restore cooperative history.')
    assert.ok(requests.some(request => request.path === '/api/admin/transaction/all' && request.query.page === '1'))
    assert.ok(await evaluate(`!!document.querySelector('#product-main a[href="/admin/transactions/new"]')`))
    await click('View')
    await until(`document.querySelector('[data-transaction-status]')`, 'System-wide must retain payment review.')
    await close()
    const liveAdminMeetings = '/admin/cooperative/meetings'
    const adminMeetingList = '/api/admin/meeting/all'
    const adminMeetingWrite = '/api/admin/meeting'
    const meetingRange = `document.querySelector('.pagination [role="status"]')?.textContent`
    const attendanceCount = `[...document.querySelectorAll('#product-main .detail-list dt')].find(term => term.textContent === 'Attendance records')?.nextElementSibling?.textContent`
    const joinButton = `document.querySelector('#product-main .detail-list ~ .inline-actions > button')`
    const meetUrl = 'https://meet.google.com/abc-defg-hij'
    const mockMeetingTab = `window.open = () => {
      window.meetTab = { closed: false, opener: window, location: { replace: href => { window.openedMeetUrl = href } }, close() { this.closed = true } }
      return window.meetTab
    }`
    await navigate(liveAdminMeetings + '?page=2', `${meetingRange} === '11–12 of 12'`)
    assert.deepEqual(requests.findLast(request => request.path === adminMeetingList)?.query, {
      page: '2', count: '10', by: 'created', order: 'desc',
    })
    assert.ok(await evaluate(detachedCards))
    assert.ok(await evaluate(`!document.querySelector('select[name=status]')`))
    assert.ok(await evaluate(`(()=>{const button=document.querySelector('.meeting-view-action');return button?.tagName==='BUTTON' && Math.abs(button.getBoundingClientRect().right-button.parentElement.getBoundingClientRect().right)<1})()`))
    await fill('input[name=q]', 'Meeting 01')
    await until(`location.search === '?q=Meeting+01' && ${meetingRange} === '1–1 of 1'`, 'Admin meeting search must reset pagination.')
    assert.deepEqual(requests.findLast(request => request.path === adminMeetingList)?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', search: 'Meeting 01',
    })
    await layout('Admin meetings 320px')
    await evaluate(`document.querySelector('.meeting-view-action').focus()`)
    await key('Enter')
    await until(`document.querySelector('#product-main .product-card')?.textContent.includes('Fresh meeting details.')`, 'Admin details must load the selected record from the server.')
    assert.ok(requests.some(request => request.path === '/api/admin/meeting/701'))
    assert.ok(await evaluate(`![...document.querySelectorAll('#product-main button')].some(button=>button.textContent.startsWith('Delete meeting'))`))
    await until(`document.querySelector('[aria-label="Attendance results"] [role=alert]')?.textContent.includes('different meeting')`, 'Attendance must reject cross-meeting records.')
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Unrelated attendance')`))
    mismatchedAttendance = false
    await click('Try again')
    await until(`${meetingRange} === '1–10 of 11' && document.querySelector('[aria-label="Meeting attendance table"]')?.textContent.includes('Attendance member 1')`, 'The selected meeting must load its attendance records.')
    await click('Next')
    await until(`${meetingRange} === '11–11 of 11'`, 'Attendance must paginate on the server.')
    await fill('select[name=attendanceStatus]', 'Excused')
    await until(`document.querySelector('[aria-label="Attendance results"] [role=alert]')?.textContent.includes('one attendance record per member')`, 'A member with no attendance for the meeting must not be shown in the filtered table.')
    unscopedAttendanceFilter = false
    await click('Try again')
    await until(`${meetingRange} === '1–1 of 1'`, 'Attendance status must reset its table to the first page.')
    assert.deepEqual(requests.findLast(request => request.path.endsWith('/701/attendance/all'))?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', status: 'Excused',
    })
    await fill('[aria-label="Attendance filters"] input[name=q]', 'no matches')
    await until(`document.querySelector('[aria-label="Attendance results"] .empty-state h3')?.textContent === 'No matching attendance records'`, 'Filtered attendance must have a dedicated empty state.')
    await evaluate(`document.querySelector('[aria-label="Attendance results"] .empty-state button').click()`)
    await until(`${meetingRange} === '1–10 of 11'`, 'Clear filters must restore all attendance.')
    await click('Edit meeting')
    assert.equal(await evaluate(`document.querySelector('dialog[open] input[name=title]').value`), 'Server meeting 01')
    assert.equal(await evaluate(`document.querySelector('dialog[open] input[name=time]').value`), '11:00')
    await click('Review details', true)
    await until(`document.querySelector('dialog[open] [role=alert]')?.textContent.includes('Change a meeting field')`, 'An unchanged meeting must remain in the form.')
    await fill('dialog[open] input[name=title]', 'Revised meeting 01')
    await fill('dialog[open] textarea[name=description]', '')
    await click('Review details', true)
    const editReview = `document.querySelector('dialog[open] h2')?.textContent === 'Review meeting changes'`
    await until(`${editReview} && document.querySelector('dialog[open] dl')?.textContent.includes('Fresh meeting details.')`, 'Review must show the description that the server will keep.')
    await layout('Meeting edit review 320px')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 640, height: 450, deviceScaleFactor: 2, mobile: false })
    await layout('Meeting edit review at 200% zoom equivalent')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false })
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Meeting edit review accessibility media')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await click('Save changes', true)
    await mutationReady()
    const editPath = `${adminMeetingWrite}/701`
    assert.equal(pending.path, editPath)
    assert.equal(pending.method, 'PUT')
    assert.deepEqual(pending.body, { title: 'Revised meeting 01' })
    const editWrites = requests.filter(request => request.path === editPath && request.method === 'PUT').length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await key('Escape')
    assert.equal(requests.filter(request => request.path === editPath && request.method === 'PUT').length, editWrites)
    assert.ok(await evaluate(editReview))
    reply(pending.res, { ...scheduledMeetings[0], ...pending.body, id: 702 })
    pending = undefined
    await until(`${editReview} && document.querySelector('[data-sonner-toaster]')?.textContent.includes('The server did not confirm the meeting changes.')`, 'A mismatched acknowledgement must keep the meeting review open.')
    await click('Edit details', true)
    assert.equal(await evaluate(`document.querySelector('dialog[open] textarea[name=description]').value`), '')
    assert.equal(await evaluate(`document.querySelector('dialog[open] input[name=title]').value`), 'Revised meeting 01')
    await fill('dialog[open] textarea[name=description]', 'Updated cooperative agenda.')
    await fill('dialog[open] input[name=date]', '2026-11-20')
    await fill('dialog[open] input[name=time]', '12:30')
    await click('Review details', true)
    await click('Save changes', true)
    await mutationReady()
    assert.equal(pending.path, editPath)
    assert.equal(pending.method, 'PUT')
    assert.deepEqual(pending.body, { title: 'Revised meeting 01', description: 'Updated cooperative agenda.', heldAt: '2026-11-20T11:30:00.000Z' })
    const beforeEditRefresh = requests.length
    Object.assign(scheduledMeetings[0], pending.body)
    reply(pending.res, scheduledMeetings[0])
    pending = undefined
    await until(`!document.querySelector('dialog[open]') && document.querySelector('#product-main h1')?.textContent === 'Revised meeting 01' && document.querySelector('#product-main .cooperative-description')?.textContent === 'Updated cooperative agenda.' && ${meetingRange} === '1–10 of 11'`, 'Acknowledged edits must refresh the meeting details and attendance.')
    assert.ok(requests.slice(beforeEditRefresh).some(request => request.path === editPath && request.method === 'GET'))
    await evaluate(mockMeetingTab)
    assert.ok(await evaluate(`${joinButton}?.textContent.includes('Open Google Meet') && ${attendanceCount} === '11'`))
    await evaluate(`${joinButton}.focus()`)
    await key('Enter')
    await mutationReady()
    assert.equal(pending.path, '/api/meeting/701')
    assert.equal(pending.method, 'POST')
    assert.equal(pending.body, '')
    assert.equal(pending.userId, administrator.id)
    assert.ok(await evaluate(`!window.openedMeetUrl && ${attendanceCount} === '11'`))
    const adminAttendance = { id: 940, meetingId: 701, userId: administrator.id, status: 'Present', joinCount: 1,
      joinedAt: '2026-11-20T11:30:00.000Z', user: { id: administrator.id, fullName: 'Test Admin' } }
    meetingAttendance.unshift(adminAttendance)
    scheduledMeetings[0].count.attendance++
    reply(pending.res, adminAttendance)
    pending = undefined
    await until(`window.openedMeetUrl === '${meetUrl}' && ${attendanceCount} === '12' && ${meetingRange} === '1–10 of 12' && document.querySelector('[aria-label="Meeting attendance table"]')?.textContent.includes('Test Admin')`, 'Joining as an admin must open the meeting and refresh its attendance count and table.')
    const finalizePath = `${editPath}/attendance/finalize`
    const finalizeDialog = `document.querySelector('dialog[open]')`
    const finalizationReview = `${finalizeDialog}?.querySelector('dl')`
    const chargeInput = 'dialog[open] input[name=chargeAmount]'
    const finalizationWrites = () => requests.filter(request => request.path === finalizePath && request.method === 'PUT').length
    await click('Finalize meeting')
    await until(`${finalizeDialog}?.querySelectorAll('input[type=checkbox]').length === 2`, 'The excusal picker must use active members without attendance who existed before the meeting.')
    assert.ok(await evaluate(`${finalizeDialog}.textContent.includes('Test Member 11') && ${finalizeDialog}.textContent.includes('Test Absent')`))
    assert.ok(requests.some(request => request.path === `${editPath}/attendance/all` && request.query.all === 'true'))
    await layout('Finalize meeting form 320px')
    await fill('dialog[open] input[type=search]', 'member11@example.com')
    await until(`${finalizeDialog}?.querySelectorAll('input[type=checkbox]').length === 1`, 'Excusal search must show only matching members.')
    await evaluate(`${finalizeDialog}.querySelector('input[type=checkbox]').click()`)
    await click('Review details', true)
    await until(`${finalizationReview}?.textContent.includes('No charge') && ${finalizationReview}.textContent.includes('Test Member 11')`, 'Review must show the selected member and optional charge.')
    assert.equal(finalizationWrites(), 0)
    await click('Finalize meeting', true)
    await mutationReady()
    assert.equal(pending.path, finalizePath)
    assert.equal(pending.method, 'PUT')
    assert.deepEqual(pending.body, { excludedUserIds: [53] })
    reply(pending.res, null, 409, 'Attendance changed. Please try again.')
    pending = undefined
    await until(`${finalizationReview}?.textContent.includes('No charge') && document.querySelector('[data-sonner-toaster]')?.textContent.includes('Attendance changed. Please try again.')`, 'A failed finalization must retain the review and display the server error.')
    await evaluate(`[...${finalizeDialog}.querySelectorAll('.dialog-body button')].find(button => button.textContent === 'Edit details').focus()`)
    await key('Enter')
    await until(`!${finalizationReview}`, 'Returning to editing must show the finalization form.')
    assert.ok(await evaluate(`${finalizeDialog}.querySelector('input[type=checkbox]')?.checked`))
    await fill(chargeInput, '0')
    await click('Review details', true)
    assert.equal(await evaluate(`document.querySelector('${chargeInput}')?.getAttribute('aria-invalid')`), 'true')
    await fill(chargeInput, '25.50')
    await click('Review details', true)
    await until(`${finalizationReview}?.textContent.includes('25.50')`, 'Review must show the exact charge in naira.')
    await layout('Meeting finalization review 320px')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 640, height: 450, deviceScaleFactor: 2, mobile: false })
    await layout('Meeting finalization review at 200% zoom equivalent')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false })
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Meeting finalization accessibility media')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await click('Finalize meeting', true)
    await mutationReady()
    assert.deepEqual(pending.body, { chargeAmount: '2550', excludedUserIds: [53] })
    const beforeDuplicateFinalize = finalizationWrites()
    await evaluate(`${finalizeDialog}.querySelector('.dialog-footer button:last-child').click()`)
    await key('Escape')
    assert.equal(finalizationWrites(), beforeDuplicateFinalize)
    assert.ok(await evaluate(`${finalizeDialog}?.getAttribute('aria-busy') === 'true'`))
    reply(pending.res, scheduledMeetings[0])
    pending = undefined
    await until(`${finalizationReview}?.textContent.includes('25.50') && document.querySelector('[data-sonner-toaster]')?.textContent.includes('The server did not confirm meeting finalization.')`, 'An unfinalized acknowledgement must allow retry without clearing the review.')
    await click('Finalize meeting', true)
    await mutationReady()
    assert.deepEqual(pending.body, { chargeAmount: '2550', excludedUserIds: [53] })
    meetingAttendance.unshift(
      { id: 941, meetingId: 701, userId: 53, status: 'Excused', joinCount: 0, joinedAt: null, user: { id: 53, fullName: 'Test Member 11' } },
      { id: 942, meetingId: 701, userId: absentMember.id, status: 'Absent', joinCount: 0, joinedAt: null, user: { id: absentMember.id, fullName: 'Test Absent' } },
    )
    Object.assign(scheduledMeetings[0], { finializedAt: '2026-11-20T13:30:00.000Z', count: { attendance: 14 } })
    const beforeFinalizationRefresh = requests.length
    reply(pending.res, scheduledMeetings[0])
    pending = undefined
    await until(`!${finalizeDialog} && !${joinButton} && ${attendanceCount} === '14' && ${meetingRange} === '1–10 of 14' && document.querySelector('[aria-label="Meeting attendance table"]')?.textContent.includes('Test Absent')`, 'A confirmed finalization must close joining and refresh attendance.')
    assert.ok(await evaluate(`!document.querySelector('#meeting-attendance-heading').parentElement.querySelector('button') && document.querySelector('#product-main .card-heading').textContent.includes('Finalized')`))
    assert.ok(requests.slice(beforeFinalizationRefresh).some(request => request.path === editPath && request.method === 'GET'))
    await go(liveAdminMeetings + '?q=Meeting+01')
    await until(`${meetingRange} === '1–1 of 1'`, 'Returning to the admin list must restore meeting search.')
    await navigate(liveAdminMeetings + '?page=1', `${meetingRange} === '1–10 of 12'`)
    await click('Schedule meeting')
    await fill('dialog[open] [name=title]', 'December planning meeting')
    await fill('dialog[open] [name=date]', '2026-12-12')
    await fill('dialog[open] [name=time]', '10:30')
    await fill('dialog[open] [name=description]', 'Review the cooperative agenda.')
    await click('Review details', true)
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Review meeting'`, 'Scheduling must require review.')
    await layout('Admin meeting review 320px')
    await click('Schedule meeting', true)
    await mutationReady()
    assert.equal(pending.path, adminMeetingWrite)
    assert.equal(pending.method, 'POST')
    assert.ok(await spinnerTurns('dialog[open] .ui-button[aria-busy="true"] .busy-glyph'), 'The schedule button spinner must rotate while the request is pending.')
    assert.deepEqual(pending.body, { title: 'December planning meeting', heldAt: '2026-12-12T09:30:00.000Z', description: 'Review the cooperative agenda.' })
    const meetingWrites = requests.filter(request => request.path === adminMeetingWrite).length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await key('Escape')
    assert.equal(requests.filter(request => request.path === adminMeetingWrite).length, meetingWrites)
    assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    reply(pending.res, null, 409, 'Calendar connection unavailable.')
    pending = undefined
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Review meeting' && [...document.querySelectorAll('[data-sonner-toast]')].some(toast => toast.textContent.includes('Calendar connection unavailable.'))`, 'A failed schedule must preserve the review.')
    await click('Schedule meeting', true)
    await mutationReady()
    const scheduled = { ...pending.body, id: 801, finializedAt: null, meetingUrl: 'https://meet.google.com/abc-defg-hij', created: '2026-12-11T10:00:00.000Z', count: { attendance: 0 } }
    scheduledMeetings.push(scheduled)
    const beforeMeetingRefresh = requests.length
    reply(pending.res, scheduled)
    pending = undefined
    await until(`!document.querySelector('dialog[open]') && location.search === '' && document.querySelector('.cooperative-list-item h2')?.textContent === 'December planning meeting'`, 'Acknowledged scheduling must reload the meetings list.')
    assert.deepEqual(requests.slice(beforeMeetingRefresh).findLast(request => request.path === adminMeetingList)?.query, {
      page: '1', count: '10', by: 'created', order: 'desc',
    })
    await evaluate(`document.querySelector('.meeting-view-action').click()`)
    await until(`location.pathname === '${liveAdminMeetings}/801' && document.querySelector('[aria-label="Attendance results"] .empty-state h3')?.textContent === 'No attendance recorded yet'`, 'A new meeting must show the attendance empty state.')
    const deleteMeetingButton = `document.querySelector('#product-main .page-actions > button.ui-button-danger')`
    assert.ok(await evaluate(`${deleteMeetingButton}?.textContent.startsWith('Delete meeting') && ${deleteMeetingButton}.parentElement.firstElementChild.textContent === 'Edit meeting'`))
    await layout('Meeting detail actions 320px')
    await evaluate(`${deleteMeetingButton}.focus()`)
    await key('Enter')
    await until(`document.querySelector('dialog[open]')?.textContent.includes('removes its event from Google Calendar')`, 'The deletion review must explain its effect on the Calendar event.')
    await layout('Delete meeting review 320px')
    await click('Delete meeting', true)
    await mutationReady()
    const deletePath = `${adminMeetingWrite}/801`
    assert.equal(pending.path, deletePath)
    assert.equal(pending.method, 'DELETE')
    reply(pending.res, { count: 1 })
    pending = undefined
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Delete meeting' && document.querySelector('[data-sonner-toaster]')?.textContent.includes('The server did not confirm deletion of the meeting.')`, 'Deletion must wait for a null acknowledgement.')
    await click('Delete meeting', true)
    await mutationReady()
    assert.equal(pending.path, deletePath)
    assert.equal(pending.method, 'DELETE')
    assert.equal(pending.body, undefined)
    scheduledMeetings.pop()
    reply(pending.res, null)
    pending = undefined
    await until(`location.pathname === '${liveAdminMeetings}' && !document.querySelector('dialog[open]') && ${meetingRange} === '1–10 of 12' && !document.querySelector('#product-main').textContent.includes('December planning meeting')`, 'Acknowledged deletion must return to the refreshed meetings list.')
    const liveAdminDues = '/admin/cooperative/dues-charges'
    await navigate(liveAdminDues, `document.querySelector('.pagination [role="status"]')?.textContent === '1–10 of 12'`)
    assert.deepEqual(requests.findLast(request => request.path === '/api/admin/dues')?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', isActive: 'true',
    })
    assert.ok(await evaluate(`document.querySelector('[aria-label="Published dues table"]').textContent.includes('90,071,992,547,409.93')`))
    const dueTotals = `document.querySelector('[aria-label="Dues payment totals"]')`
    await until(`${dueTotals}?.textContent.includes('90,071,992,547,409.93') && ${dueTotals}.textContent.includes('16,000.01')`, 'All-years dues totals must use exact amounts and exclude other transaction types.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/admin/transaction/all' && request.query.all === 'true')?.query, {
      all: 'true', type: 'DUES', search: 'DUES', status: 'CONFIRMED,PENDING',
    })
    assert.ok(!requests.some(request => request.path === '/api/admin/dues/18'))
    await fill('select[name=sort]', 'nameAsc')
    const dueDetailsPath = liveAdminDues + '/18?sort=nameAsc'
    await until(`document.querySelector('a[href="${dueDetailsPath}"]')`, 'The due link must carry the current list filters.')
    await evaluate(`document.querySelector('a[href="${dueDetailsPath}"]').focus()`)
    await key('Enter')
    const duePaymentRows = `document.querySelector('#product-main .transactions-table tbody')`
    await until(`location.pathname === '${liveAdminDues}/18' && ${duePaymentRows}?.children.length === 10 && !document.querySelector('dialog[open]')`, 'Opening a due must navigate to its own page and load its first payment page.')
    assert.ok(requests.some(request => request.path === '/api/admin/dues/18'))
    assert.ok(await evaluate(`document.querySelector('#product-main').textContent.includes('Fresh due details from the server.')`))
    assert.deepEqual(requests.findLast(request => request.path === '/api/admin/dues/18/payments')?.query, {
      page: '1', count: '10', by: 'created', order: 'desc',
    })
    assert.ok(await evaluate(`['Ada Member 1', 'Tomi Member 2', 'Test Member'].every(name => ${duePaymentRows}.textContent.includes(name))`))
    await layout('Admin due payment records 320px')
    await evaluate(`document.querySelector('[aria-label="Due payment pagination"] button:last-of-type').focus()`)
    await key('Enter')
    await until(`document.querySelector('[aria-label="Due payment pagination"] [aria-current="page"]')?.textContent === 'Page 2 of 2' && ${duePaymentRows}.textContent.includes('Previous due payment 8')`, 'The due page must request additional payment pages.')
    await fill('select[name=reviewStatus]', 'PENDING')
    await until(`${duePaymentRows}?.children.length === 2`, 'The payment status filter must reload page one.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/admin/dues/18/payments')?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', status: 'PENDING',
    })
    await fill('select[name=reviewStatus]', '')
    await until(`${duePaymentRows}?.children.length === 10`, 'Clearing the payment status must restore all payments for the selected due.')
    const paymentReadsBeforeReview = requests.filter(request => request.path === '/api/admin/dues/18/payments').length
    for (const [payment, accepted] of [[adminDuePayments[1], true], [adminDuePayments[2], false]]) {
      await evaluate(`[...${duePaymentRows}.rows].find(row => row.textContent.includes(${JSON.stringify(payment.note)})).querySelector('button').focus()`)
      await key('Enter')
      await until(`document.querySelectorAll('dialog[open]').length === 1 && document.querySelector('[data-transaction-status]')`, 'A pending dues payment must open the shared review dialog.')
      assert.ok(await evaluate(`[...document.querySelectorAll('dialog[open]')].at(-1).textContent.includes(${JSON.stringify(payment.depositedBy.firstName)})`))
      await fill('[data-transaction-status]', accepted ? 'CONFIRMED' : 'REJECTED')
      await click(accepted ? 'Confirm payment' : 'Reject payment', true)
      await mutationReady()
      assert.equal(pending.path, `/api/admin/dues/18/payment/${payment.id}`)
      assert.deepEqual(pending.body, { isAccepted: accepted })
      const status = accepted ? 'CONFIRMED' : 'REJECTED'
      Object.assign(payment, { status, reviewedById: administrator.id, reviewedBy: administrator, reviewedAt: '2026-11-29T15:00:00Z' })
      reply(pending.res, payment)
      pending = undefined
      const label = accepted ? 'Confirmed' : 'Rejected'
      await until(`!document.querySelector('dialog[open]') && ${duePaymentRows} && [...${duePaymentRows}.rows].some(row => row.textContent.includes(${JSON.stringify(payment.note)}) && row.textContent.includes(${JSON.stringify(label)}))`, 'A review acknowledgement must close the payment dialog and update the due’s payment row.')
    }
    assert.equal(requests.filter(request => request.path === '/api/admin/dues/18/payments').length, paymentReadsBeforeReview + 2)
    await navigate(dueDetailsPath, `${duePaymentRows}?.children.length === 10 && !document.querySelector('dialog[open]')`)
    await go(liveAdminDues + '?sort=nameAsc')
    await until(`location.pathname === '${liveAdminDues}' && document.querySelector('select[name=sort]')?.value === 'nameAsc'`, 'The back link must restore the dues list filters.')
    await until(`${dueTotals}?.textContent.includes('90,071,992,554,409.95') && ${dueTotals}.querySelectorAll('.metric-value')[1]?.textContent.includes('₦0.00')`, 'Confirming and rejecting dues payments must refresh the summary.')
    await go(liveAdminDues + '?view=charges')
    await until(`document.querySelector('[aria-label="Charge payment totals"]')?.textContent.includes('12,345.00') && document.querySelector('[aria-label="Charge payment totals"]').textContent.includes('2,000.01')`, 'Charges totals must use charge payments and exclude rejected records.')
    assert.ok(requests.some(request => request.path === '/api/admin/transaction/all' && request.query.type === 'FINE_PAYMENT'))
    assert.ok(await evaluate(`document.querySelector('#product-main .empty-state')?.textContent.includes('Charge records are being prepared.') && !document.querySelector('#product-main table, #product-main .page-actions')`))
    await go(liveAdminDues)
    await until(`document.querySelector('.pagination [role="status"]')?.textContent === '1–10 of 12'`, 'Returning to Dues must restore server pagination.')
    await evaluate(`document.querySelector('[aria-label="Published dues pagination"] button:last-of-type').focus()`)
    await key('Enter')
    await until(`document.querySelector('.pagination [role="status"]')?.textContent === '11–12 of 12'`, 'Admin dues must load the next server page.')
    await fill('select[name=active]', 'false')
    await until(`document.querySelector('[aria-label="Published dues table"]')?.textContent.includes('Inactive server due')`, 'The activity filter must load inactive dues and reset the page.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/admin/dues')?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', isActive: 'false',
    })
    const publishedName = 'Winter equipment dues'
    await click('Create due')
    await fill('dialog[open] [name=title]', publishedName)
    await fill('dialog[open] [name=amount]', '12500.01')
    await fill('dialog[open] [name=dueDate]', '2026-12-01')
    await fill('dialog[open] [name=description]', 'Equipment for the cooperative.')
    await click('Review details', true)
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Review due' && document.querySelector('dialog[open]').textContent.includes('All members')`, 'The due must be reviewed before publishing.')
    await layout('Admin due review 320px')
    await click('Create due', true)
    await mutationReady()
    assert.equal(pending.path, '/api/admin/dues')
    assert.deepEqual(pending.body, { name: publishedName, amount: '1250001', dueDate: '2026-12-01', description: 'Equipment for the cooperative.' })
    const adminDueWrites = requests.filter(request => request.path === '/api/admin/dues' && request.method === 'POST').length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await key('Escape')
    assert.equal(requests.filter(request => request.path === '/api/admin/dues' && request.method === 'POST').length, adminDueWrites)
    assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    reply(pending.res, null, 409, 'Unable to publish right now.')
    pending = undefined
    await until(`document.querySelector('dialog[open]')?.textContent.includes('Winter equipment dues') && [...document.querySelectorAll('[data-sonner-toast]')].some(toast => toast.textContent.includes('Unable to publish right now.'))`, 'A rejected publication must preserve the review.')
    await click('Create due', true)
    await mutationReady()
    const publishedDue = { ...pending.body, id: 61, createdById: administrator.id, isActive: true, created: '2026-11-30T10:00:00Z', dueDate: '2026-12-01T00:00:00.000Z' }
    dueDefinitions.push({ ...publishedDue, payment: [] })
    reply(pending.res, publishedDue)
    pending = undefined
    await until(`!document.querySelector('dialog[open]') && location.search === '' && document.querySelector('[aria-label="Published dues table"]')?.textContent.includes('Winter equipment dues')`, 'A matching acknowledgement must close the review and refresh active dues.')
    await layout('Published admin dues 320px')
    await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: adminSeed })
    const memberSession = { ...adminSession, user: { ...member, role: 'user' }, accessToken: 'member-dashboard' }
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(memberSession))})` })
    const year = new Date().getUTCFullYear()
    const beforeMember = requests.length
    await navigate('/user/home', `document.querySelector('.contribution-chart') && document.querySelector('.wealth-value')`)
    assert.deepEqual(await evaluate(`[...document.querySelector('select[name=reportingYear]').options].map(option => Number(option.value))`),
      Array.from({ length: year - 2026 + 1 }, (_, index) => 2026 + index))
    assert.equal(await evaluate(`document.querySelector('select[name=reportingYear]').value`), String(year))
    const allTimeBalance = await evaluate(`document.querySelector('.wealth-value').textContent`)
    assert.ok(allTimeBalance.includes('90,071,992,637,409.94'))
    const statsRequests = requests.slice(beforeMember).filter(request => request.path === '/api/dashboard/stats')
    assert.ok(statsRequests.some(request => !Object.hasOwn(request.query, 'period')))
    assert.ok(statsRequests.some(request => request.query.period === String(year)))
    assert.ok(requests.slice(beforeMember).some(request => request.path === '/api/dashboard/graph' && request.query.month === '12'))
    assert.equal(await evaluate(`document.querySelector('#product-main').textContent.includes('Illustrative')`), false)
    await until(`document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') === '100'`, 'Confirmed contributions above target must cap the progress bar at 100%.')
    await click('View data table')
    assert.ok(await evaluate(`document.querySelector('[aria-label="Chart data"]').textContent.includes('90,071,992,547,409.93')`))
    await click('3M')
    await until(`document.querySelector('button[aria-pressed="true"]')?.textContent === '3M' && document.querySelector('.contribution-chart')`, 'The selected chart range must load.')
    assert.ok(requests.slice(beforeMember).some(request => request.path === '/api/dashboard/graph' && request.query.month === '3'))
    if (year > 2026) {
      await fill('select[name=reportingYear]', String(year - 1))
      await until(`document.querySelector('.dashboard-yearly-total').textContent.includes('80,000.01')`, 'The selected year must load new totals.')
      await until(`document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') === '50'`, 'The new year must use its own target and confirmed amounts.')
      assert.ok(await evaluate(`document.querySelector('.dashboard-balance-grid').textContent.includes('160,000.02')`))
      assert.deepEqual(requests.findLast(request => request.path === '/api/dashboard/stats')?.query, { period: String(year - 1) })
      assert.equal(await evaluate(`document.querySelector('.wealth-value').textContent`), allTimeBalance)
    }
    await layout('Connected Member Home 320px')
    await navigate('/user/transactions?period=&q=Payment+1&status=PENDING&start=2026-11-01&end=2026-11-01&sort=noteAsc', `document.querySelector('.transaction-history tbody tr')`)
    const filtered = requests.findLast(request => request.path === '/api/transaction/all')
    assert.deepEqual(filtered.query, { page: '1', count: '10', by: 'note', order: 'asc', search: 'Payment 1', status: 'PENDING', from: '2026-11-01', to: '2026-11-01' })
    await click('Clear filters')
    await until(`location.search === '' && document.querySelector('select[name=period]')?.value === ${JSON.stringify(String(year))}`, 'Clearing member filters must restore the current year.')
    const liveMeetings = '/user/cooperative/meetings'
    await navigate(liveMeetings, `document.querySelector('.pagination [role="status"]')?.textContent === '1–10 of 12'`)
    assert.deepEqual(requests.findLast(request => request.path === '/api/meeting/all')?.query, { page: '1', count: '10', by: 'created', order: 'desc' })
    assert.ok(await evaluate(detachedCards))
    await evaluate(`document.querySelector('[aria-label="Meeting pagination"] button:last-of-type').focus()`)
    await key('Enter')
    await until(`location.search === '?page=2' && document.querySelector('.pagination [role="status"]')?.textContent === '11–12 of 12'`, 'Member meetings must use server page two.')
    await until(`document.activeElement.getAttribute('aria-label') === 'Meeting pagination'`, 'Member meeting pagination must restore focus after loading.')
    await fill('input[name=q]', 'Meeting 12')
    await until(`location.search === '?q=Meeting+12' && document.querySelector('.pagination [role="status"]')?.textContent === '1–1 of 1'`, 'Server meeting search must reset the page and use filtered totals.')
    await fill('input[name=start]', '2026-11-19')
    await until(`location.search.includes('start=2026-11-19') && document.querySelector('input[name=start]').getAttribute('value') === '2026-11-19'`, 'The meeting start date must finish updating the URL.')
    await fill('input[name=end]', '2026-11-19')
    await until(`location.search.includes('end=2026-11-19') && document.querySelector('input[name=end]').getAttribute('value') === '2026-11-19'`, 'The meeting end date must finish updating the URL.')
    await fill('select[name=sort]', 'titleAsc')
    for (let attempt = 0; attempt < 150 && !requests.some(request => request.path === '/api/meeting/all' && request.query.by === 'title'); attempt++) {
      await sleep(100)
    }
    await until(`document.querySelector('.cooperative-list-item')?.textContent.includes('Server meeting 12')`, 'Filtered backend meeting must render.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/meeting/all')?.query, {
      page: '1', count: '10', by: 'title', order: 'asc', search: 'Meeting 12',
      from: '2026-11-19T00:00:00.000+01:00', to: '2026-11-19T23:59:59.999+01:00',
    })
    const meetingQuery = await evaluate('location.search')
    const meetingStart = Date.parse(meetingRecords.find(meeting => meeting.id === 712).heldAt)
    await evaluate(`window.realMeetingNow = Date.now; Date.now = () => ${meetingStart - 60_000}`)
    await evaluate(`document.querySelector('.meeting-view-action').click()`)
    await heading('Server meeting 12 details')
    assert.ok(requests.some(request => request.path === '/api/meeting/712'))
    const joinPath = '/api/meeting/712'
    const meetLink = `document.querySelector('#product-main a[href="${meetUrl}"]')`
    assert.ok(await evaluate(`${joinButton}?.textContent.includes('Join meeting') && ${joinButton}.disabled && !${meetLink}`))
    assert.equal(await evaluate(`document.getElementById(${joinButton}.getAttribute('aria-describedby'))?.textContent`), 'Hang tight! The link will unlock automatically when the meeting starts.')
    const requestsBeforeStart = requests.length
    assert.equal(await evaluate(`(() => {
      const originalOpen = window.open
      let opened = false
      window.open = () => { opened = true; return null }
      ${joinButton}.click()
      window.open = originalOpen
      return opened
    })()`), false, 'A disabled join must not open a tab.')
    assert.ok(!requests.slice(requestsBeforeStart).some(request => request.path === joinPath && request.method === 'POST'))
    assert.equal(await evaluate(attendanceCount), '0')
    assert.ok(await evaluate(`!document.querySelector('#product-main').textContent.includes('Absent')`))
    await layout('Member join meeting 320px')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 640, height: 450, deviceScaleFactor: 2, mobile: false })
    await layout('Member join meeting at 200% zoom equivalent')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false })
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Member join meeting accessibility media')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await evaluate(`(() => {
      const clockStart = window.realMeetingNow()
      Date.now = () => ${meetingStart - 600} + window.realMeetingNow() - clockStart
      window.dispatchEvent(new Event('focus'))
    })()`)
    await until(`${joinButton} && !${joinButton}.disabled && Date.now() >= ${meetingStart}`, 'Join must enable at the scheduled time without reloading.')
    const memberTabIds = async () => (await cdp('Target.getTargets')).targetInfos.filter(target => target.type === 'page')
    const beforeJoinTabs = new Set((await memberTabIds()).map(target => target.targetId))
    await evaluate(`${joinButton}.focus()`)
    await key('Enter')
    await mutationReady()
    assert.equal(pending.path, joinPath)
    assert.equal(pending.method, 'POST')
    assert.equal(pending.body, '')
    assert.ok(await evaluate(`${joinButton}?.getAttribute('aria-busy') === 'true' && !${meetLink}`))
    const pendingTab = (await memberTabIds()).find(target => !beforeJoinTabs.has(target.targetId))
    assert.equal(pendingTab?.url, 'about:blank', 'Chrome must reserve a tab without navigating to Google Meet before acknowledgement.')
    await evaluate(`${joinButton}.click()`)
    assert.equal(requests.filter(request => request.path === joinPath && request.method === 'POST').length, 1)
    reply(pending.res, null, 409, 'The meeting could not be joined.')
    pending = undefined
    await until(`!${joinButton}?.hasAttribute('aria-busy') && document.querySelector('[data-sonner-toaster]')?.textContent.includes('The meeting could not be joined.')`, 'An unsuccessful join must show the server error and allow retry.')
    for (let attempt = 0; attempt < 40 && (await memberTabIds()).some(target => target.targetId === pendingTab.targetId); attempt++) await sleep(50)
    assert.ok(!(await memberTabIds()).some(target => target.targetId === pendingTab.targetId), 'Failed joins must close the reserved tab.')
    await cdp('Page.bringToFront')
    await evaluate(mockMeetingTab)
    const joinRecord = { id: 920, meetingId: 712, userId: member.id, status: 'Present', joinCount: 1, joinedAt: '2026-11-19T10:00:00.000Z' }
    await evaluate(`${joinButton}.click()`)
    await mutationReady()
    reply(pending.res, { ...joinRecord, userId: member.id + 1 })
    pending = undefined
    await until(`window.meetTab?.closed && !window.openedMeetUrl && document.querySelector('[data-sonner-toaster]')?.textContent.includes('The server did not confirm your meeting join.')`, 'Another member’s attendance must leave the join unconfirmed.')
    await evaluate(`${joinButton}.click()`)
    await mutationReady()
    meetingRecords.find(meeting => meeting.id === 712).attendance.push(joinRecord)
    reply(pending.res, joinRecord)
    pending = undefined
    await until(`window.openedMeetUrl === '${meetUrl}' && window.meetTab.opener === null && !window.meetTab.closed && !${joinButton}?.hasAttribute('aria-busy') && ${attendanceCount} === '1'`, 'Matching attendance must open the validated meeting URL with no opener and refresh the count.')
    await evaluate(`window.open = () => null; ${joinButton}.click()`)
    await mutationReady()
    reply(pending.res, { ...joinRecord, joinCount: 2 })
    pending = undefined
    await until(`${meetLink}?.target === '_blank' && ${attendanceCount} === '1'`, 'A blocked tab must expose a link after the rejoin is acknowledged without increasing the number of attendance records.')
    assert.equal(requests.filter(request => request.path === joinPath && request.method === 'POST').length, 4)
    await evaluate('Date.now = window.realMeetingNow; delete window.realMeetingNow')
    await go(liveMeetings + meetingQuery)
    await until(`document.querySelector('.cooperative-list-item')?.textContent.includes('Server meeting 12')`, 'Back from member meeting details must restore the filtered list.')
    await layout('Signed-in member meeting filters and detached cards 320px')
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Signed-in member meetings accessibility media')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await fill('input[name=q]', 'no matching meeting')
    await until(`document.querySelector('#product-main .empty-state h2')?.textContent === 'No meetings match your filters' && document.querySelector('#product-main .empty-state svg[aria-hidden="true"]')`, 'Filtered meeting results must show a calendar empty state.')
    await evaluate(`document.querySelector('#product-main .empty-state button').click()`)
    await until(`location.search === '' && document.querySelector('.pagination [role="status"]')?.textContent === '1–10 of 12'`, 'The empty-state action must restore the full server list.')
    meetingRecords.length = 0
    await navigate(liveMeetings + '?sort=oldest', `document.querySelector('#product-main .empty-state h2')?.textContent === 'No meetings yet'`)
    assert.equal(await evaluate(`document.querySelector('#product-main .empty-state p').textContent`), 'Scheduled meetings will appear here.')
    await layout('Empty member meetings 320px')

    await navigate('/user/cooperative', `document.querySelector('#product-main')?.textContent.includes('Server active meeting')`)
    assert.ok(await evaluate(`document.querySelector('button.meeting-view-action')?.textContent === 'View meeting' && !document.querySelector('#product-main').textContent.includes('Unattributed charge')`))
    const liveDues = '/user/cooperative/dues-charges'
    await go(liveDues)
    await until(`document.querySelector('.pagination [role="status"]')?.textContent === '1–10 of 13'`, 'The dues list must paginate definitions, including newly published dues.')
    assert.ok(await evaluate(detachedCards))
    assert.ok(await evaluate(`document.querySelector('.cooperative-list-item').textContent.includes('Winter equipment dues') && document.querySelector('.cooperative-list-item').textContent.includes('No payment submitted')`))
    const annualDuesCard = `[...document.querySelectorAll('.cooperative-list-item')].find(card => card.querySelector('h2')?.textContent === 'Server annual dues')`
    assert.ok(await evaluate(`(${annualDuesCard}).textContent.includes('90,071,992,547,409.93') && (${annualDuesCard}).textContent.includes('2 payments')`))
    await evaluate(`(${annualDuesCard}).querySelector('button').click()`)
    await until(`document.querySelector('dialog[open]')?.textContent.includes('Second payment for annual dues')`, 'Due details must show multiple payments for the same definition.')
    assert.ok(await evaluate(`document.querySelector('dialog[open]').textContent.includes('80.50') && !document.querySelector('dialog[open]').textContent.includes('Another member’s receipt')`))
    await layout('Grouped dues payment details 320px')
    await close()
    await evaluate(`document.querySelector('[aria-label="Dues payment pagination"] button:last-of-type').focus()`)
    await key('Enter')
    await until(`location.search === '?page=2' && document.querySelector('.pagination [role="status"]')?.textContent === '11–13 of 13'`, 'Dues must request page two.')
    await fill('select[name=status]', 'CONFIRMED')
    await until(`location.search === '?status=CONFIRMED' && document.querySelector('.pagination [role="status"]')?.textContent === '1–6 of 6'`, 'Dues filters must reset the page and use the filtered server count.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/due/all')?.query, { page: '1', count: '10', by: 'created', order: 'desc', status: 'CONFIRMED' })
    await evaluate(`document.querySelector('.cooperative-list-item button').click()`)
    await until(`document.querySelector('dialog[open]')?.textContent.includes('Server dues receipt 2')`, 'Due details must show the selected definition’s matching payment.')
    await close()
    await navigate(liveDues + '?sort=nameAsc&start=2026-11-30&end=2026-11-30', `document.querySelector('.cooperative-list-item h2')?.textContent === 'Server annual dues'`)
    assert.deepEqual(requests.findLast(request => request.path === '/api/due/all')?.query, {
      page: '1', count: '10', by: 'name', order: 'asc', from: '2026-11-30T00:00:00.000+01:00', to: '2026-11-30T23:59:59.999+01:00',
    })
    await navigate(liveDues + '?status=REJECTED', `document.querySelector('.empty-state')?.textContent.includes('No dues payments match on this page.')`)
    assert.ok(await evaluate(`!document.querySelector('.cooperative-list-item')`))
    await click('Submit dues payment')
    await until(`[...document.querySelectorAll('dialog[open] select[name=duesTypeId] option')].some(option => option.textContent === 'Winter equipment dues')`, 'Members must be able to select the new due for payment.')
    await fill('dialog[open] select[name=duesTypeId]', '18')
    await fill('dialog[open] select[name=bankAccountId]', '3')
    await fill('dialog[open] input[name=period]', '2026-11')
    const duesDocument = await cdp('DOM.getDocument')
    const duesFileInput = await cdp('DOM.querySelector', { nodeId: duesDocument.root.nodeId, selector: 'dialog[open] input[type=file]' })
    const uploadsBeforeDues = requests.filter(request => request.path === '/api/util/upload').length
    await cdp('DOM.setFileInputFiles', { nodeId: duesFileInput.nodeId, files: [receipt] })
    await until(`!document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`, 'An acknowledged receipt upload must enable dues review.')
    await click('Review payment', true)
    await layout('Dues payment review 320px')
    await click('Submit dues payment', true)
    await mutationReady()
    assert.equal(pending.path, '/api/due')
    assert.deepEqual(pending.body, { bankAccountId: 3, duesTypeId: 18, period: '2026-11-01T00:00:00.000Z', attachmentUrl: 'https://uploads.test/cooperative-receipt.pdf' })
    const duesWriteCount = requests.filter(request => request.path === '/api/due' && request.method === 'POST').length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await sleep(100)
    assert.equal(requests.filter(request => request.path === '/api/due' && request.method === 'POST').length, duesWriteCount)
    reply(pending.res, null, 409, 'Dues receipt rejected')
    pending = undefined
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Review dues payment' && document.querySelector('[data-sonner-toast]')?.textContent.includes('Dues receipt rejected')`, 'A failed dues write must preserve the review and show the server error.')
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await mutationReady()
    assert.equal(requests.filter(request => request.path === '/api/util/upload').length, uploadsBeforeDues + 1)
    const duesRecord = { ...records[0], id: 1011, type: 'DUES', amount: dueOption.amount, period: pending.body.period, attachmentUrl: pending.body.attachmentUrl, note: 'New dues receipt' }
    const foreignPayment = { ...duesRecord, id: 1012, userId: 77 }
    reply(pending.res, { ...dueOption, payments: [...dueDefinitions[0].payment, foreignPayment] })
    pending = undefined
    await until(`document.querySelector('dialog[open] h2')?.textContent === 'Review dues payment' && document.querySelector('dialog[open] .dialog-footer button:last-child')?.getAttribute('aria-disabled') !== 'true'`, 'A response containing only a foreign match must leave the review open and ready to retry.')
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    await mutationReady()
    dueDefinitions[0].payment.unshift(duesRecord)
    reply(pending.res, { ...dueOption, payments: [...dueDefinitions[0].payment, foreignPayment] })
    pending = undefined
    await until(`!document.querySelector('dialog[open]') && location.search === '' && (${annualDuesCard})?.textContent.includes('3 payments')`, 'Acknowledged dues payments must refresh the existing definition.')
    assert.equal(await evaluate(`document.querySelector('.pagination [role="status"]').textContent`), '1–10 of 13')
    await layout('Connected member dues 320px')
    await navigate(liveDues + '?q=Another+member', `document.querySelector('.empty-state')?.textContent.includes('No dues payments match on this page.')`)
    assert.ok(await evaluate(`!document.querySelector('.cooperative-list-item')`))
    console.log('Cooperative browser checks passed, including meeting attendance, scheduling, editing and deletion, dues history, receipt submission and retry, account ownership, filters, keyboard and 320px reflow.')
  }
  if (!uploadsOnly && !detailsOnly && !bankSettingsOnly && !memberAccessOnly && !overlaysOnly && !mobileControlsOnly && !feedbackImagesOnly && !cooperativeOnly && !legalOnly) {
  let seed
  for (const role of usersOnly ? ['Admin'] : ['user', 'Admin']) {
    profile = role === 'user' ? member : administrator
    const session = { user: { ...profile, role }, accessToken: `browser-${role}-token`, refreshToken: 'browser-refresh', expiresAt: Date.now() + 3600000 }
    if (seed) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed }).catch(error => { if (!error.message.includes('Script not found')) throw error })
    seed = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })).identifier
    const base = role === 'user' ? '/user' : '/admin'
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    if (!usersOnly) {
    await navigate(`${base}/transactions`, `document.querySelector('.transaction-history tbody tr')`)
    assert.ok(await evaluate(`!!document.querySelector('header .account-avatar-photo')`))
    assert.ok((await evaluate(`document.querySelector('.transaction-history').textContent`)).includes('92,233,720,368,547,758.07'))
    await click('Next'); await until(`document.querySelector('.pagination')?.textContent.includes('11–12 of 12')`, 'Page two must load.')
    await click('Previous'); await until(`document.querySelector('.pagination')?.textContent.includes('1–10 of 12')`, 'Page one must load.')
    failRead = true; await click('Refresh'); await until(`document.querySelector('.transaction-history')?.textContent.includes('Showing the last loaded results')`, 'Failed refresh must preserve data.')
    await click('Try again'); await until(`!document.querySelector('.transaction-history').textContent.includes('Showing the last loaded results')`, 'Refresh must recover.')
    await click('View'); await until(`document.querySelector('dialog[open]')?.textContent.includes('fresh server details')`, 'Details must fetch fresh data.')
    for (let i = 0; i < 6; i++) { await key('Tab'); assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`)) }
    if (role === 'Admin') {
      await fill('[data-transaction-status]', 'CONFIRMED'); await until(`document.querySelector('dialog[open] .dialog-footer').textContent.includes('Confirm payment')`, 'Approval needs explicit confirmation.')
      await click('Confirm payment', true); await mutationReady(); assert.deepEqual(pending.body, { isAccepted: true })
      await key('Escape'); assert.equal(await evaluate(`document.querySelectorAll('dialog[open]').length`), 1)
      const count = requests.filter(request => request.method === 'PUT').length
      await evaluate(`[...document.querySelectorAll('dialog[open]')].at(-1).querySelector('.dialog-footer button:last-child').click()`); await sleep(100)
      assert.equal(requests.filter(request => request.method === 'PUT').length, count)
      reply(pending.res, null, 409); pending = undefined
      await until(`[...document.querySelectorAll('[data-sonner-toast]')].some(toast=>toast.textContent.includes('Please retry this request.'))`, 'Review errors must preserve the dialog.')
      await click('Confirm payment', true); await mutationReady()
      const row = records.find(record => record.id === Number(pending.path.split('/').at(-1)))
      Object.assign(row, { status: 'CONFIRMED', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T10:00:00Z' }); reply(pending.res, row); pending = undefined
      await until(`!document.querySelector('dialog[open]')`, 'Acknowledged approval must close transaction details.')
    } else await close()
    await navigate(`${base}/transactions/new`, `document.querySelector('[name="bankAccountId"]')`)
    for (const [name, value] of Object.entries({ bankAccountId: '3', amount: '92233720368547758.07', period: '2026-11', ...(role === 'Admin' ? { memberId: '42', depositedAt: '2026-11-18', note: 'Recorded payment' } : { date: '2026-11-18', notes: 'Local payment' }) })) await fill(`[name="${name}"]`, value)
    if (role === 'user') {
      await writeFile(`${directory}/receipt.png`, await readFile(`${root}/public/brand/legacy-tree.png`))
      await writeFile(`${directory}/invalid.exe`, 'invalid receipt')
      const document = await cdp('DOM.getDocument')
      const { nodeId } = await cdp('DOM.querySelector', { nodeId: document.root.nodeId, selector: 'input[type="file"]' })
      await cdp('DOM.setFileInputFiles', { nodeId, files: [`${directory}/receipt.png`] })
      await until(`document.querySelector('#product-main')?.textContent.includes('receipt.png')`, 'The selected receipt must remain in the draft.')
      await cdp('DOM.setFileInputFiles', { nodeId, files: [`${directory}/invalid.exe`] })
      await until(`document.querySelector('#product-main')?.textContent.includes('Dismiss file error')`, 'Invalid replacement must report an error.')
      assert.ok((await evaluate(`document.querySelector('#product-main').textContent`)).includes('receipt.png'))
      await click('Dismiss file error and keep current file')
    }
    await click('Review transaction'); await until(`document.querySelector('dialog[open]')?.textContent.includes('92,233,720,368,547,758.07')`, 'Creation/draft review must keep every kobo.')
    if (role === 'Admin') {
      await click('Create transaction', true); await mutationReady(); assert.equal(pending.body.amount, '9223372036854775807'); assert.equal(pending.body.attachmentUrl, undefined)
      const created = { ...records[0], ...pending.body, id: 99, userId: 42, source: 'Admin', status: 'CONFIRMED', attachmentUrl: null, period: pending.body.period + 'T00:00:00Z', created: '2026-11-19T11:00:00Z', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T11:00:00Z' }
      delete created.memberId; records.unshift(created); reply(pending.res, created); pending = undefined
      await until(`location.pathname==='/admin/transactions'`, 'Acknowledged creation must return to transactions.')
    } else {
      await click('Submit transaction', true); await mutationReady()
      const created = { ...records[0], ...pending.body, id: 100, source: 'User', status: 'PENDING', reviewedById: null, reviewedBy: null, reviewedAt: null, period: pending.body.period + 'T00:00:00Z' }
      records.unshift(created); reply(pending.res, created); pending = undefined
      await until(`location.pathname==='/user/transactions'`, 'Acknowledged member creation must return to history.')
    }

    await navigate(`${base}/profile`, `document.querySelector('.profile-summary')`)
    assert.equal(await evaluate(`[...document.querySelectorAll('.account-avatar-photo')].filter(image=>image.getClientRects().length).length`), 2)
    await click('Edit profile'); await until(`document.querySelector('dialog[open] #profile-form')`, 'Profile editor must open.')
    assert.equal(await evaluate(`[...document.querySelectorAll('#profile-form input')].filter(input=>input.required).length`), 4)
    assert.ok(!(await evaluate(`document.querySelector('#profile-form').textContent`)).toLowerCase().includes('optional')); await close()
    await navigate(`${base}/home`, `document.querySelector('svg.contribution-chart')`)
    await navigate(`${base}/transactions`, `document.querySelector('.transaction-history tbody tr')`)
    for (const width of [960, 600, 320]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: 720, deviceScaleFactor: 1, mobile: false }); await settle(); await layout(`${role} ${width}px history`)
      await click('View'); await until(`document.querySelector('dialog[open] dl')`, 'Responsive details must load.'); await settle(); await layout(`${role} ${width}px details`)
      if (width === 320) await screenshot(`${role}-transactions-320`); await close()
    }
    await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
    await layout(`${role} 200% text`); await screenshot(`${role}-transactions-text`)
    await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout(`${role} accessibility mode`) }
    await cdp('Emulation.setEmulatedMedia', { features: [] }); await evaluate(`document.documentElement.dataset.theme='dark'`); await layout(`${role} dark theme`); await screenshot(`${role}-transactions-dark`)
    }
    if (role === 'Admin') {
      if (!usersOnly) {
      await navigate('/admin/bank-accounts', `document.querySelector('.table-region tbody td')`)
      await layout('Bank accounts 320px')
      for (const mode of ['Add bank account']) {
        await click(mode); await until(`document.querySelector('dialog[open] #bank-account-form')`, 'Bank form must open.')
        await fillLabel('Bank name', 'Test bank'); await fillLabel('Account name', 'Cooperative account'); await fillLabel('Account number', '0012345678')
        await click('Review details', true); await until(`document.querySelector('dialog[open]')?.textContent.includes('0012345678')`, 'Bank review must preserve leading zeros.')
        assert.equal(await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`), false); await layout('Bank review 320px'); await screenshot('bank-320-review'); await close()
      }
      assert.ok(!requests.some(request => request.path === '/api/admin/bank' && request.method !== 'GET'))
      }
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
      await navigate('/admin/members', `document.querySelector('.member-directory tbody tr')`)
      assert.equal(requests.filter(request => request.path === '/api/admin/user/all').at(-1).query.isActive, 'true')
      await click('Next'); await until(`document.querySelector('.member-directory .pagination')?.textContent.includes('11–12 of 12')`, 'User pagination must use server totals.')
      await click('Previous'); await until(`document.querySelector('.member-directory .pagination')?.textContent.includes('1–10 of 12')`, 'User page one must load.')
      failRead = true; await click('Refresh'); await until(`document.querySelector('.member-directory')?.textContent.includes('Showing the last loaded results')`, 'User read errors must preserve loaded results.')
      assert.equal(await evaluate(`document.querySelectorAll('.member-directory a.member-view').length`), 0)
      await click('Try again'); await until(`document.querySelector('.member-directory a.member-view')`, 'User refresh must recover.')
      await navigate('/admin/members?activity=inactive', `document.querySelector('.member-directory')?.textContent.includes('inactive@example.com')`)
      assert.equal(requests.filter(request => request.path === '/api/admin/user/all').at(-1).query.isActive, 'false')
      await navigate('/admin/members?q=member0&sort=emailAsc', `document.querySelector('.member-directory .pagination')?.textContent.includes('1–1 of 1')`)
      assert.equal(requests.filter(request => request.path === '/api/admin/user/all').at(-1).query.search, 'member0')
      await navigate('/admin/members', `document.querySelector('.member-directory tbody tr')`)
      for (const width of [1366, 960, 600, 320]) {
        await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await settle(); await layout(`User directory ${width}px`)
      }
      await screenshot('admin-users-320')
      await click('Add user'); await until(`document.querySelector('#add-user-form')`, 'The prepared user form must open.')
      const beforeCreate = requests.length
      await click('Review user details', true); await until(`document.querySelector('#add-user-form [aria-invalid="true"]')`, 'User form must validate required fields.')
      assert.equal(await evaluate(`document.activeElement.name`), 'firstName')
      assert.equal(await evaluate(`[...document.querySelectorAll('#add-user-form input')].filter(input=>input.required).length`), 4)
      assert.ok(!(await evaluate(`document.querySelector('#add-user-form').textContent`)).toLowerCase().includes('optional'))
      for (const [label, value] of Object.entries({ 'First name': 'New', 'Last name': 'Member', 'Email address': 'new@example.com', 'Phone number': '+234 800 999 9999' })) await fillLabel(label, value)
      await click('Review user details', true); await until(`document.querySelector('dialog[open]')?.textContent.includes('new@example.com')`, 'Prepared user details must be reviewable.')
      assert.equal(await evaluate(`[...document.querySelectorAll('dialog[open] button')].find(button=>button.textContent==='Create user').disabled`), false)
      await layout('Add user review 320px'); await screenshot('admin-add-user-320')
      await click('Back to details', true); assert.equal(await evaluate(`document.querySelector('#new-user-email').value`), 'new@example.com')
      for (let i = 0; i < 15; i++) { await key('Tab', i % 2 ? 1 : 0); assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`)) }
      await close(); assert.equal(requests.length, beforeCreate, 'Prepared user form must make no requests.')
      await evaluate(`[...document.querySelectorAll('a.member-view')].find(a=>a.getClientRects().length&&a.href.endsWith('/42')).focus()`); await key('Enter')
      await until(`location.pathname==='/admin/members/42'&&document.querySelector('.transaction-history tbody tr')`, 'Keyboard directory action must open the selected user.')
      assert.ok(await evaluate(`document.querySelector('.profile-summary').textContent.includes('Selected user')`))
      assert.ok(await evaluate(`document.querySelector('.profile-fields').parentElement.textContent.includes('Engineer')`))
      assert.equal(await evaluate(`JSON.parse(localStorage.getItem('legacy-wealth-session')).user.id`), 1)
      assert.equal(await evaluate(`document.querySelector('.topbar-account').textContent.includes('Admin')`), true)
      assert.ok(requests.some(request => request.path === '/api/admin/user/42/transaction/all'))
      assert.ok((await evaluate(`document.querySelector('.transaction-history').textContent`)).includes('92,233,720,368,547,758.07'))
      await layout('Selected user 320px'); await screenshot('admin-user-details-320')
      await navigate('/admin/members/42?status=PENDING', `document.querySelector('.transaction-history tbody tr')`)
      await click('View'); await until(`document.querySelector('dialog[open]')?.textContent.includes('fresh server details')`, 'Selected user payments must fetch scoped fresh details.')
      const selectedTransaction = requests.filter(request => /^\/api\/admin\/user\/42\/transaction\/\d+$/.test(request.path)).at(-1).path
      await fill('[data-transaction-status]', 'REJECTED'); await click('Reject payment', true); await mutationReady()
      assert.equal(pending.path, selectedTransaction); assert.deepEqual(pending.body, { isAccepted: false })
      const scopedRow = records.find(record => record.id === Number(pending.path.split('/').at(-1)))
      Object.assign(scopedRow, { status: 'REJECTED', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T10:00:00Z' }); reply(pending.res, scopedRow); pending = undefined
      await until(`!document.querySelector('dialog[open]')`, 'Acknowledged scoped rejection must close transaction details.')
      await navigate('/admin/members/43', `document.querySelector('.transaction-history')?.textContent.includes('No transactions found')`)
      assert.ok(!(await evaluate(`document.querySelector('#product-main').textContent`)).includes('Payment 2'))
      await navigate('/admin/members/999', `document.querySelector('#product-main button')?.textContent==='Try again'`)
      await navigate('/admin/members/invalid', `document.querySelector('#product-main')?.textContent.includes('Invalid user')`)
      await navigate('/admin/members/42', `document.querySelector('.transaction-history tbody tr')`)
      await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
      await layout('Selected user 200% text'); await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
      for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout('User details accessibility mode') }
      await cdp('Emulation.setEmulatedMedia', { features: [] }); await evaluate(`document.documentElement.dataset.theme='dark'`); await layout('User details dark')
      console.log('Admin user directory, scoped details/review, preparation form, session isolation, keyboard and responsive checks passed.')
    }
    if (!usersOnly) console.log(`${role}: browser payment, passport, profile, keyboard, reflow, text, theme and media checks passed.`)
  }
  const before = requests.length
  await navigate('/preview/user/transactions', `document.querySelector('.transaction-history')`)
  assert.equal(await evaluate(`document.querySelectorAll('.transaction-history tbody tr').length`), 0)
  await sleep(300); assert.equal(requests.length, before)
  for (const [path, condition] of [['/preview/admin/members', `document.querySelector('.member-directory')`], ['/preview/admin/members/42', `document.querySelector('#product-main')?.textContent.includes('User details preview')`]]) {
    await navigate(path, condition); await sleep(300); assert.equal(requests.length, before)
  }
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.removeItem('legacy-wealth-session')` })
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
  await navigate('/login', `document.querySelector('.auth-brand-tagline')`)
  assert.equal(await evaluate(`document.querySelector('.auth-brand-tagline').textContent`), 'Rooted in trust. Growing together.')
  assert.ok(await evaluate(`document.querySelector('.auth-brand-tagline').getBoundingClientRect().bottom < document.querySelector('.auth-hand-illustration').getBoundingClientRect().top`))
  await layout('Login tagline desktop'); await screenshot('login-tagline')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 960, height: 720, deviceScaleFactor: 1, mobile: false }); await layout('Login tagline 960px')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: false }); await layout('Login 320px')
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('.auth-brand-panel')).display`), 'none')
  console.log('Preview isolation and unconnected bank forms passed. Live APIs, actual browser zoom controls and screen readers were not tested.')
  }
  if (feedbackImagesOnly) {
    const tree=await readFile(`${root}/public/brand/legacy-tree.png`)
    ws.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.method==='Fetch.requestPaused')void cdp('Fetch.fulfillRequest',{requestId:data.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/png'}],body:tree.toString('base64')})})
    await cdp('Fetch.enable',{patterns:[{urlPattern:'https://uploads.test/*'}]})
    for(const name of ['one.png','two.png','late.png','admin.png'])await writeFile(`${directory}/${name}`,tree)
    await writeFile(`${directory}/invalid.exe`,'not an image')
    let seed
    const signIn=async role=>{profile=role==='Admin'?administrator:member;const session={user:{...profile,role},accessToken:'feedback-images-'+role,refreshToken:'test-refresh',expiresAt:Date.now()+3600000};if(seed)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:seed});seed=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')`})).identifier;return session}
    const select=async names=>{const doc=await cdp('DOM.getDocument');const {nodeId}=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'input[name=feedbackImages]'});await cdp('DOM.setFileInputFiles',{nodeId,files:names.map(n=>`${directory}/${n}`)})}
    const uploaded=()=>requests.filter(r=>r.path==='/api/util/upload').length
    const sent=()=>requests.filter(r=>r.path==='/api/feedback').length
    const waitUploads=async n=>{for(let i=0;i<150&&imageUploads.length<n;i++)await sleep(100);assert.ok(imageUploads.length>=n,'Expected independent image uploads.')}
    const release=(name,error)=>{const index=imageUploads.findIndex(u=>u.file.name===name);assert.ok(index>=0,'Upload must match selected file.');const[u]=imageUploads.splice(index,1);assert.deepEqual(u.fields,['files']);reply(u.res,error?null:[u.uploaded],error?503:200,error);return u.uploaded.fileUrl}
    const ready=()=>`!document.querySelector('.feedback-page button[type=submit]').disabled&&!document.querySelector('.feedback-page button[type=submit]').hasAttribute('aria-busy')`
    const clearToasts=async()=>{await evaluate(`document.querySelectorAll('[data-close-button]').forEach(b=>b.click())`);await until(`!document.querySelector('[data-sonner-toast]')`,'Toasts must dismiss.')}
    const acknowledge=()=>{const record={...pending.body,id:feedbackRows.length+101,userId:profile.id,member:profile,created:new Date().toISOString(),updated:new Date().toISOString(),images:pending.body.images.map((imageUrl,index)=>({id:700+index,imageUrl,caption:`Image ${index}`})).reverse()};feedbackRows.push(record);reply(pending.res,record);pending=undefined;return record}
    await signIn('user');await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false})
    await navigate('/user/feedback',`document.querySelector('input[name=feedbackImages]')`)
    const originalSession=await evaluate(`localStorage.getItem('legacy-wealth-session')`)
    await fill('[name=subject]','Feedback with images');await fill('[name=message]','Please review these screenshots.')
    await select(['one.png','two.png']);await waitUploads(2);assert.equal(sent(),0,'Selection must upload without submitting feedback.')
    assert.equal(await evaluate(`document.querySelectorAll('.feedback-selected-image').length`),2);assert.ok(!(await evaluate(ready())))
    const oneUrl=release('one.png');release('two.png','Image upload refused by the backend.')
    await until(`document.querySelector('.feedback-selected-image [role=alert]')?.textContent==='Image upload refused by the backend.'`,'Partial uploads must retain exact errors.')
    assert.ok(!(await evaluate(ready())));await clearToasts();await click('Retry upload');await waitUploads(1)
    assert.equal(uploaded(),3,'Retry must upload only the failed file.');const twoUrl=release('two.png');await until(ready(),'Acknowledged images must enable send.')
    await select(['one.png']);await sleep(100);assert.equal(uploaded(),3,'Selecting the same image again must not upload twice.')
    await select(['invalid.exe']);await until(`document.querySelector('.feedback-image-picker .field-error')`,'Invalid images must be rejected.');assert.equal(uploaded(),3);assert.equal(await evaluate(`document.querySelectorAll('.feedback-selected-image').length`),2)
    await click('Dismiss file error');await until(ready(),'Dismissing validation errors must preserve acknowledged images.')
    await select(['late.png']);await waitUploads(1);await evaluate(`document.querySelector('button[aria-label="Remove image: late.png"]').click()`);release('late.png');await sleep(100)
    assert.equal(await evaluate(`document.querySelectorAll('.feedback-selected-image').length`),2,'Removed pending uploads must ignore late results.');await until(ready(),'Removing pending images must restore send.')
    await click('Send feedback');await mutationReady();assert.equal(pending.path,'/api/feedback');assert.deepEqual(pending.body,{category:'Suggestion',subject:'Feedback with images',message:'Please review these screenshots.',images:[oneUrl,twoUrl]})
    assert.equal(await evaluate(`document.querySelectorAll('.feedback-selected-image').length`),2,'Pending writes must retain images.')
    const count=sent();await evaluate(`document.querySelector('.feedback-page form').requestSubmit()`);await sleep(100);assert.equal(sent(),count,'Pending sends must not duplicate writes.')
    reply(pending.res,null,409,'Feedback save refused.');pending=undefined;await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Feedback save refused.')`,'Feedback errors must remain unchanged.')
    assert.equal(await evaluate(`document.querySelector('[name=subject]').value`),'Feedback with images');assert.equal(await evaluate(`document.querySelectorAll('.feedback-selected-image').length`),2)
    await clearToasts();await click('Send feedback');await mutationReady();assert.equal(uploaded(),4,'Feedback retry must reuse all acknowledged uploads.')
    reply(pending.res,{...pending.body,id:100,userId:42,member,created:new Date().toISOString(),updated:new Date().toISOString(),images:[{id:700,imageUrl:oneUrl,caption:null}]});pending=undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('did not confirm the feedback images')`,'Incomplete acknowledgement must preserve files.');await clearToasts()
    await click('Send feedback');await mutationReady();const created=acknowledge();await until(`document.querySelector('[name=subject]').value===''&&!document.querySelector('.feedback-selected-image')`,'Only acknowledged feedback must clear images and fields.')
    assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`),originalSession);assert.ok(!(await evaluate(`document.querySelector('.feedback-page').textContent`)).includes('Feedback with images'),'Submitted content must not appear beneath the form.');await clearToasts()
    await signIn('Admin');await navigate('/admin/feedback/new',`document.querySelector('input[name=feedbackImages]')`);await fill('[name=subject]','Admin feedback');await fill('[name=message]','One image example.');await select(['admin.png']);await waitUploads(1);const adminUrl=release('admin.png');await until(ready(),'Admin images must acknowledge.');await click('Send feedback');await mutationReady();assert.deepEqual(pending.body.images,[adminUrl]);acknowledge();await until(`!document.querySelector('.feedback-selected-image')`,'Admin feedback must clear only after acknowledgement.');await clearToasts()
    await navigate('/admin/feedback',`document.querySelector('.feedback-table tbody tr')||document.querySelector('.feedback-list-page tbody tr')`)
    await evaluate(`[...document.querySelectorAll('tbody tr')].find(row=>row.textContent.includes('Feedback with images')).querySelector('button').click()`)
    await until(`document.querySelectorAll('dialog[open] .feedback-stored-image').length===2`,'Admin details must show all stored images.')
    await until(`[...document.querySelectorAll('dialog[open] .feedback-image-preview img')].every(i=>i.naturalWidth>0)`,'Image thumbnails must load.')
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('dialog[open] .feedback-stored-image a')].map(a=>a.getAttribute('href'))`),created.images.map(i=>i.imageUrl))
    assert.ok(!(await evaluate(`document.querySelector('dialog[open]').textContent`)).includes('Feedback ID'))
    for(let i=0;i<6;i++){await key('Tab');assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`),'Image links must stay within the modal focus loop.')}
    await key('Tab',8);assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`))
    await layout('Feedback images details 320px');await evaluate(`document.querySelector('dialog[open] .dialog-body').scrollTop=400`);await screenshot('feedback-images-details-320')
    for(const width of [600,960,1366]){await cdp('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await layout('Feedback images '+width)}
    await cdp('Emulation.setDeviceMetricsOverride',{width:320,height:900,deviceScaleFactor:1,mobile:false});await evaluate(`window.savedFonts=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,s]of window.savedFonts)e.style.fontSize=s*2+'px'`);await layout('Feedback images 200% text');await evaluate(`for(const[e,s]of window.savedFonts)e.style.fontSize=s`)
    for(const features of [[{name:'prefers-reduced-motion',value:'reduce'}],[{name:'forced-colors',value:'active'}]]){await cdp('Emulation.setEmulatedMedia',{features});await layout('Feedback images accessibility')}
    await cdp('Emulation.setEmulatedMedia',{features:[]});await evaluate(`document.documentElement.dataset.theme='dark'`);await layout('Feedback images dark');await screenshot('feedback-images-dark-320')
    await evaluate(`document.querySelector('dialog[open] .feedback-image-preview img').dispatchEvent(new Event('error'))`);await until(`document.querySelector('dialog[open]').textContent.includes('Image preview unavailable')`,'Broken previews must retain usable links.');assert.equal(await evaluate(`document.querySelectorAll('dialog[open] .feedback-stored-image a').length`),2);await close()
    await navigate('/admin/feedback/new',`document.querySelector('input[name=feedbackImages]')`);await select(['late.png']);await waitUploads(1);await evaluate(`document.querySelector('header button[aria-label="Sign out"]').click()`);await until(`location.pathname==='/login'`,'Sign-out must cancel pending uploads.');release('late.png');await sleep(100);assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`),null)
    const beforePreview=requests.length;await navigate('/preview/user/feedback',`document.querySelector('input[name=feedbackImages]')`);await select(['one.png','two.png']);await until(`document.querySelectorAll('.feedback-selected-image').length===2`,'Preview selection must stay local.');await fill('[name=subject]','Local preview');await fill('[name=message]','Local images.');await click('Save feedback draft');await sleep(100);assert.equal(requests.length,beforePreview);await layout('Feedback image picker 320px');await screenshot('feedback-image-picker-320')
    console.log('Feedback image browser checks passed: member/admin multi-image selection uploads immediately, exact URL-array POST, partial failure/retry/duplicate guards, removed/account-change cancellation, write-error URL reuse, full acknowledgement and clearing, admin galleries/fallbacks, unchanged errors, previews and keyboard/mobile/text/theme/media checks. Live API/S3, mobile keyboards, browser zoom and screen readers were not tested.')
  }
  if (mobileControlsOnly) {
    profile = administrator
    const session = { user: { ...administrator, role: 'Admin' }, accessToken: 'mobile-controls-admin', refreshToken: 'test-refresh', expiresAt: Date.now() + 3600000 }
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })
    const metrics = async (width=320,height=900) => {await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await sleep(100)}
    const dismissToasts = async () => {await evaluate(`document.querySelectorAll('[data-close-button]').forEach(b=>b.click())`);await until(`!document.querySelector('[data-sonner-toast]')`,'Toast dismissal must finish.')}
    const datesFit = async label => {
      await layout(label)
      const fields = await evaluate(`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,height:r.height}};return [...document.querySelectorAll('.ui-date-input')].map(e=>({input:rect(e),field:rect(e.closest('.field')),wrapper:rect(e.parentElement),type:e.type,label:e.labels[0]?.textContent,overflow:e.scrollWidth-e.clientWidth}))})()`)
      assert.ok(fields.length>0,label+' needs date fields')
      for(const f of fields) assert.ok(f.label&&f.input.height>=44&&f.input.left>=f.field.left-1&&f.input.right<=f.field.right+1&&f.wrapper.right<=f.field.right+1&&f.overflow<=1,`${label}: ${JSON.stringify(f)}`)
    }
    const compact = async label => {
      await settle();await layout(label)
      const r=await evaluate(`(()=>{const d=document.querySelector('dialog[open]'),b=d.getBoundingClientRect(),buttons=[...d.querySelector('.dialog-footer').children].map(e=>{const r=e.getBoundingClientRect();return{top:r.top,width:r.width,height:r.height}});return{height:b.height,center:b.y+b.height/2,viewport:innerHeight,buttons,locked:document.body.style.position==='fixed',mobile:d.dataset.mobileSize,wrap:getComputedStyle(d).whiteSpace,overflow:d.querySelector('.dialog-layout').scrollWidth-d.querySelector('.dialog-layout').clientWidth}})()`)
      assert.ok(r.mobile==='content'&&r.locked&&r.wrap==='normal'&&r.overflow<=1&&r.height<r.viewport-64&&Math.abs(r.center-r.viewport/2)<2,`${label}: compact dialog must fit its content: ${JSON.stringify(r)}`)
      assert.ok(r.buttons.every(b=>b.width>=44&&b.height>=44&&Math.abs(b.top-r.buttons[0].top)<1),label+' footer targets')
    }
    await metrics()
    await navigate('/admin/transactions', `document.querySelector('.transaction-filter-fields input[type="date"]')&&document.querySelector('.transactions-table tbody tr')`)
    await datesFit('Empty date filters 320px')
    assert.equal(await evaluate(`document.querySelector('.date-input-placeholder')`),null,'Native empty date display must remain unchanged.')
    await evaluate(`document.querySelector('.transaction-filters input[type=date]').focus()`);await key('Tab')
    for(let i=0;i<10&&await evaluate(`document.activeElement.matches('.ui-date-input')`);i++)await key('Tab');await until(`!document.activeElement.matches('.ui-date-input')`,'Tab must leave the date control.')
    const fromId=await evaluate(`document.querySelectorAll('.transaction-filters input[type=date]')[0].id`),toId=await evaluate(`document.querySelectorAll('.transaction-filters input[type=date]')[1].id`)
    await fill(`[id=${JSON.stringify(fromId)}]`,'2026-01-01');await until(`location.search.includes('start=2026-01-01')&&document.querySelectorAll('.transaction-filters input[type=date]')[0].getAttribute('value')==='2026-01-01'`,'From date must finish rendering its URL filter.');await fill(`[id=${JSON.stringify(toId)}]`,'2026-11-30')
    await until(`location.search.includes('start=2026-01-01')&&location.search.includes('end=2026-11-30')&&document.querySelectorAll('.transaction-filters input[type=date]')[1].getAttribute('value')==='2026-11-30'`,'Date values must reach URL filters.')
    assert.equal(await evaluate(`document.querySelectorAll('.transaction-filters .date-input-placeholder').length`),0)
    await datesFit('Filled date filters 320px');await screenshot('date-filters-320')
    await evaluate(`document.querySelectorAll('.transaction-filters input[type=date]')[0].focus()`)
    const beforeKey=await evaluate(`document.activeElement.value`)
    for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38})
    await until(`document.activeElement.value!==${JSON.stringify(beforeKey)}`,'Native keyboard editing must still update the selected date.')
    await click('Clear filters');await until(`!location.search&&[...document.querySelectorAll('.transaction-filters input[type=date]')].every(e=>!e.value)`,'Clearing filters must clear dates.');await datesFit('Cleared date filters')
    await screenshot('date-filters-empty-320')
    for(const width of [375,600,960]){await metrics(width);await datesFit('Date filters '+width)}await metrics()
    await evaluate(`window.savedFonts=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,s]of window.savedFonts)e.style.fontSize=s*2+'px'`)
    await datesFit('Date filters 200% text');await evaluate(`for(const[e,s]of window.savedFonts)e.style.fontSize=s`)
    for(const features of [[{name:'prefers-reduced-motion',value:'reduce'}],[{name:'forced-colors',value:'active'}]]){await cdp('Emulation.setEmulatedMedia',{features});await datesFit('Date fields media')}
    await cdp('Emulation.setEmulatedMedia',{features:[]});await evaluate(`document.documentElement.dataset.theme='dark'`);await datesFit('Date fields dark');await screenshot('date-filters-dark-320')
    await navigate('/admin/members/42', `document.querySelector('.member-access-actions')`);await datesFit('Selected user date filters');await click('Disable user');await compact('Disable member 320px');await screenshot('member-access-compact-320');await close()
    directoryUsers[0].isActive=false
    await navigate('/admin/members/42', `document.querySelector('.member-access-actions')`);await click('Enable user');await compact('Enable member 320px');await close()
    const beforePreview=requests.length
    for(const role of ['user','admin']){
      await navigate(`/preview/${role}/transactions/new`,`document.querySelector('input[type=date]')`);await datesFit(role+' payment dates')
      const date='input[type=date]',month='input[type=month]';const defaults=await evaluate(`[document.querySelector('${date}').value,document.querySelector('${month}').value]`)
      await fill(date,'');await fill(month,'');await evaluate(`document.querySelector('#product-main').focus()`)
      assert.equal(await evaluate(`document.querySelector('.date-input-placeholder')`),null,'No custom date/month prompts should be added.')
      await datesFit(role+' empty payment dates');await fill(date,defaults[0]);await fill(month,defaults[1]);await datesFit(role+' restored dates')
      assert.equal(await evaluate(`document.querySelector('input[type=date]').max.length`),10)
    }
    assert.equal(requests.length,beforePreview,'Date entry previews must stay isolated.')
    await navigate('/admin/bank-accounts', `document.querySelector('.bank-account-actions')`)
    assert.deepEqual(await evaluate(`[...document.querySelector('.bank-account-actions').options].map(o=>o.textContent)`),['Active','Inactive'])
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('.table-region th')].map(e=>e.textContent)`),['Bank','Account name','Account number','Status','Actions'])
    assert.ok(await evaluate(`document.querySelector('.bank-account-actions').getBoundingClientRect().width<160`),'Bank status dropdown must be compact.')
    const position=await evaluate(`document.querySelector('.bank-account-actions').getBoundingClientRect().x`)
    const shift=await evaluate(`(()=>{const e=document.querySelector('.table-region');e.scrollLeft=64;return e.scrollLeft})()`)
    assert.ok(shift>0&&Math.abs(await evaluate(`document.querySelector('.bank-account-actions').getBoundingClientRect().x`)-position+shift)<1,'Status dropdown must scroll with all columns.')
    await evaluate(`document.querySelector('.table-region').scrollLeft=0`)
    await fill('.bank-account-actions','false');await compact('Bank status confirmation');await screenshot('bank-confirmation-compact-320')
    await evaluate(`window.bankFonts=[...document.querySelectorAll('dialog[open] *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,s]of window.bankFonts)e.style.fontSize=s*2+'px'`)
    await layout('Bank confirmation 200% text')
    assert.ok(await evaluate(`(()=>{const d=document.querySelector('dialog[open]'),l=d.querySelector('.dialog-layout'),f=d.querySelector('.dialog-footer');return l.scrollWidth-l.clientWidth<=1&&[...f.children].every(b=>Math.abs(b.getBoundingClientRect().top-f.children[0].getBoundingClientRect().top)<1)})()`),'Table-owned confirmation must wrap text and keep footer actions on one row.')
    await screenshot('bank-confirmation-text-200');await evaluate(`for(const[e,s]of window.bankFonts)e.style.fontSize=s`)
    assert.equal(pending,undefined,'Selecting bank status must review before write.')
    await click('Deactivate account',true);await mutationReady();assert.equal(pending.path,'/api/admin/bank/3');assert.deepEqual(pending.body,{isActive:false})
    assert.equal(await evaluate(`document.querySelector('.bank-account-actions').value`),'true','Bank status must wait for acknowledgement.')
    await key('Escape');assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    const writes=requests.filter(r=>r.method==='PUT').length;await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`);await sleep(100);assert.equal(requests.filter(r=>r.method==='PUT').length,writes)
    reply(pending.res,null,409,'Bank status update refused.');pending=undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Bank status update refused.')`,'Bank errors must stay unchanged.');await dismissToasts()
    await click('Deactivate account',true);await mutationReady();bankRows[0].isActive=false;reply(pending.res,bankRows[0]);pending=undefined
    await until(`!document.querySelector('dialog[open]')&&!document.querySelector('.table-region').textContent.includes('0012345678')`,'Acknowledged inactive account must leave active results.');await dismissToasts()
    await fill('.form-grid select','false');await until(`document.querySelector('.bank-account-actions')?.value==='false'`,'Inactive accounts must offer activation.')
    await fill('.bank-account-actions','true');await compact('Bank activation');await click('Activate account',true);await mutationReady();assert.deepEqual(pending.body,{isActive:true});bankRows[0].isActive=true;reply(pending.res,bankRows[0]);pending=undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.table-region').textContent.includes('No inactive')`,'Activation must refresh inactive results.');await dismissToasts()
    await fill('.form-grid select','true');await until(`document.querySelector('.bank-account-actions')`,'Active results must load.');await evaluate(`const table=document.querySelector('.table-region');table.scrollLeft=table.scrollWidth;table.scrollIntoView({block:'center'})`);await screenshot('bank-status-dropdown-320');await evaluate(`document.querySelector('.table-region').scrollLeft=0`)
    await click('Next');await until(`document.querySelector('.pagination')?.textContent.includes('11–12')`,'Final bank page must load.')
    for(const id of [13,14]){
      await fill('.bank-account-actions','false');await click('Deactivate account',true);await mutationReady();assert.equal(pending.path,`/api/admin/bank/${id}`);const bank=bankRows.find(b=>b.id===id);bank.isActive=false;reply(pending.res,bank);pending=undefined
      await until(`!document.querySelector('dialog[open]')&&!document.querySelector('.table-region').textContent.includes(${JSON.stringify(bank.accountNumber)})`,'Updated last-page account must leave results.');await dismissToasts()
    }
    await until(`document.querySelector('.pagination')?.textContent.includes('Page 1 of 1')`,'Removing the last row on a later page must return to the previous page.')
    await navigate('/preview/admin/bank-accounts',`document.querySelector('#product-main')?.textContent.includes('No account records')`);assert.equal(await evaluate(`document.querySelector('.bank-account-actions')`),null)
    console.log('Mobile controls passed: native date/month empty display and keyboard editing, selected/cleared values, bounds at320/375/600/960 and200% text/media/themes, previews, compact member confirmations, short Active/Inactive table dropdown scrolling, both bank status writes, acknowledgement/error/pending guards and last-page recovery. Actual iOS Safari/pickers, mobile keyboards, browser zoom and screen readers were not tested.')
  }
  if (memberAccessOnly) {
    profile = administrator
    const session = { user: { ...administrator, role: 'Admin' }, accessToken: 'member-access-admin', refreshToken: 'test-refresh', expiresAt: Date.now() + 3600000 }
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })
    records[0].depositedAt = '2026-12-05T00:00:00Z'
    records[1].depositedAt = null
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/admin/members/42', `document.querySelector('.member-access-actions')&&document.querySelector('.transactions-table tbody tr')`)
    const initialSession = await evaluate(`localStorage.getItem('legacy-wealth-session')`)
    assert.equal(await evaluate(`document.querySelectorAll('.member-access-actions > .inline-actions button').length`), 2, 'Exactly one activity button and one role button must be present.')
    const headers = await evaluate(`[...document.querySelectorAll('.transactions-table th')].map(header=>header.textContent)`)
    assert.deepEqual(headers.slice(0, 4), ['Payment period', 'Payment date', 'Type', 'Status'])
    const firstCells = await evaluate(`[...document.querySelector('.transactions-table tbody tr').cells].map(cell=>cell.textContent)`)
    assert.equal(firstCells[0], 'November 2026'); assert.equal(firstCells[1], '5 Dec 2026')
    assert.equal(await evaluate(`document.querySelectorAll('.transactions-table tbody tr')[1].cells[1].textContent`), 'Not provided')
    await evaluate(`document.querySelector('.member-access-actions button').focus()`); await key('Enter')
    await until(`document.querySelector('dialog[open]')?.textContent.includes('Confirm that this user should no longer have account access')`, 'Disabling a user requires confirmation.')
    for (let i = 0; i < 6; i++) { await key('Tab'); assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`)) }
    await key('Tab', 8); assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`))
    await click('Disable user', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/user/42/deactivate'); assert.equal(pending.method, 'PUT'); assert.deepEqual(pending.body, { isActive: false })
    assert.ok(!(await evaluate(`document.querySelector('.member-access-actions').textContent`)).includes('User disabled'), 'User status must wait for acknowledgement.')
    await key('Escape'); assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    const writesBefore = requests.filter(request => request.method === 'PUT').length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`); await sleep(100)
    assert.equal(requests.filter(request => request.method === 'PUT').length, writesBefore)
    reply(pending.res, null, 403, 'User access update refused'); pending = undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('User access update refused')`, 'Backend access errors must remain unchanged.')
    assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    await evaluate(`document.querySelectorAll('[data-sonner-toast] [data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Disable user', true); await mutationReady(); Object.assign(directoryUsers[0], { isActive: false }); reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.member-access-actions .badge')?.textContent==='User disabled'`, 'Acknowledged disable must update the selected user page.')
    assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), initialSession)
    await evaluate(`document.querySelectorAll('[data-sonner-toast] [data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Enable user'); await click('Enable user', true); await mutationReady()
    assert.deepEqual(pending.body, { isActive: true }); Object.assign(directoryUsers[0], { isActive: true }); reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.member-access-actions .badge')?.textContent==='User enabled'`, 'Enable must become disable after acknowledgement.')
    await evaluate(`document.querySelectorAll('[data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Make administrator'); await until(`document.querySelector('dialog[open]')?.textContent.includes('Grant this user administrator access')`, 'Promotion requires review.')
    await click('Make administrator', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/user/42/admin'); assert.deepEqual(pending.body, { isAdmin: true })
    assert.ok(!(await evaluate(`document.querySelector('.profile-account-badges').textContent`)).includes('Administrator'))
    Object.assign(directoryUsers[0], { role: 'Admin', isAdmin: false }); reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.profile-account-badges').textContent.includes('Administrator')`, 'Matching promotion acknowledgement must refresh the role.')
    assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), initialSession)
    assert.equal(await evaluate(`document.querySelector('.member-access-actions .badge').textContent`), 'User enabled')
    assert.ok(await evaluate(`[...document.querySelectorAll('.member-access-actions button')].some(button=>button.textContent.trim()==='Remove administrator'&&!button.disabled)`))
    await evaluate(`document.querySelectorAll('[data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Remove administrator'); await click('Remove administrator', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/user/42/admin'); assert.deepEqual(pending.body, { isAdmin: false })
    reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('did not confirm')`, 'A mismatched demotion acknowledgement must not show success.')
    assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`))
    await evaluate(`document.querySelectorAll('[data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Remove administrator', true); await mutationReady()
    Object.assign(directoryUsers[0], { role: 'User', isAdmin: false, isActive: false }); reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.profile-account-badges').textContent.includes('Member')`, 'Confirmed demotion must update role and restore promotion.')
    assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), initialSession)

    for (const width of [960, 600, 320]) { await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await layout('User access ' + width) }
    await evaluate(`document.querySelector('.member-access-actions').scrollIntoView({block:'center'})`); await screenshot('member-access-320')
    await evaluate(`document.querySelector('.transactions-table').scrollIntoView({block:'center'})`); await screenshot('period-history-320')
    await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
    await layout('User access 200% text'); await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout('User access media') }
    await cdp('Emulation.setEmulatedMedia', { features: [] }); await evaluate(`document.documentElement.dataset.theme='dark'`); await layout('User access dark mode')
    await navigate('/admin/members/1', `document.querySelector('.member-access-actions')`)
    assert.ok(await evaluate(`[...document.querySelectorAll('.member-access-actions > .inline-actions button')].every(button=>button.disabled)`), 'Self-access changes must not lock out the administrator.')
    await navigate('/admin/members/42', `document.querySelector('.member-access-actions')`)
    await click('Enable user'); await click('Enable user', true); await mutationReady(); Object.assign(directoryUsers[0], { isActive: true }); reply(pending.res, directoryUsers[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]')`, 'Enable must acknowledge before further actions.'); await evaluate(`document.querySelectorAll('[data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Success toast must dismiss.')
    await click('Disable user'); await click('Disable user', true); await mutationReady()
    const late = pending; pending = undefined
    await evaluate(`localStorage.removeItem('legacy-wealth-session');window.dispatchEvent(new StorageEvent('storage',{key:'legacy-wealth-session',newValue:null}))`)
    await until(`location.pathname==='/login'`, 'Account changes must cancel pending access writes.')
    reply(late.res, directoryUsers[0]); await sleep(200); assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), null)
    const beforePreview = requests.length
    await navigate('/preview/admin/members/42', `document.querySelector('#product-main')?.textContent.includes('User details preview')`)
    assert.equal(await evaluate(`document.querySelector('.member-access-actions')`), null); await sleep(200); assert.equal(requests.length, beforePreview)
    console.log('User access/history browser checks passed: single activity/role toggles, exact disable/enable/promotion/demotion writes, review and pending guards, matching acknowledgement, unchanged errors, session isolation, self protection, cancellation, previews, period/payment-date columns, keyboard, 320px/text/themes/media. Live writes, screen readers and actual browser zoom were not tested.')
  }
  if (overlaysOnly) {
    const session = { user: { ...administrator, role: 'Admin' }, accessToken: 'overlays-admin', refreshToken: 'test-refresh', expiresAt: Date.now() + 3600000 }
    profile = administrator
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })
    const metrics = async (height = 900) => { await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height, deviceScaleFactor: 1, mobile: true }); await sleep(100) }
    const clearToasts = async () => { await evaluate(`document.querySelectorAll('[data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Toasts must dismiss.') }
    const stableDialog = async label => {
      await settle(); await layout(label)
      const result = await evaluate(`(()=>{const d=[...document.querySelectorAll('.ui-dialog[open]')].at(-1),f=d.querySelector(':scope > .dialog-layout > .dialog-footer'),buttons=[...f.children].map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}}),r=d.getBoundingClientRect();return {buttons,dialog:{x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom},scroll:d.scrollHeight-d.clientHeight,locked:document.body.style.position==='fixed'}})()`)
      assert.ok(result.locked && result.scroll <= 1 && result.dialog.bottom <= await evaluate('innerHeight'), `${label}: ${JSON.stringify(result)}`)
      assert.ok(result.buttons.every(b=>b.width>=44&&b.height>=44&&b.right<=result.dialog.x+result.dialog.width), `${label}: compact buttons must retain targets`)
      assert.ok(result.buttons.every(b=>Math.abs(b.y-result.buttons[0].y)<=1), `${label}: buttons must share a row`)
      assert.equal(await evaluate(`getComputedStyle([...document.querySelectorAll('.ui-dialog[open]')].at(-1),'::backdrop').backdropFilter`), 'blur(4px)', `${label}: the dialog backdrop must blur the page.`)
      return result.dialog
    }
    const toastAlignment = async label => {
      await settle()
      const r = await evaluate(`(()=>{const t=document.querySelector('[data-sonner-toast]'),b=t.querySelector('[data-close-button]'),s=b.querySelector('svg'),d=t.closest('dialog'),f=d?.querySelector(':scope > .dialog-layout > .dialog-footer'),rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,x:r.x+r.width/2,y:r.y+r.height/2}};return{toast:rect(t),button:rect(b),icon:rect(s),dialog:d?rect(d):null,footer:f?rect(f):null}})()`)
      assert.ok(Math.abs(r.button.x-r.icon.x)<1&&Math.abs(r.button.y-r.icon.y)<1&&Math.abs(r.toast.y-r.button.y)<1, `${label}: close icon must be centered: ${JSON.stringify(r)}`)
      assert.ok(r.button.width>=44&&r.button.height>=44&&r.button.right<=r.toast.right&&r.button.top>=r.toast.top, label+' close target bounds')
      if(r.dialog) assert.ok(r.toast.left>=r.dialog.left&&r.toast.right<=r.dialog.right&&r.toast.top>=r.dialog.top&&r.toast.bottom<r.footer.top, `${label}: modal toast must fit above footer: ${JSON.stringify(r)}`)
    }
    const tap = async selector => {
      const point = await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}),r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`)
      await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{...point, radiusX: 1, radiusY: 1}] })
      await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await metrics(); await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    await navigate('/preview/admin/transactions/new', `document.querySelector('[name="memberId"]')`)
    await evaluate('window.scrollTo(0,180)'); const scroll = await evaluate('window.scrollY')
    assert.ok(scroll>0, 'Background scroll restoration needs a scrolled page.')
    await tap('button[aria-label="Open navigation"]'); await until(`document.querySelector('#mobile-navigation-drawer[open]')`, 'Touch must open the drawer.')
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('#mobile-navigation-drawer'),'::backdrop').backdropFilter`), 'blur(4px)')
    await sleep(650); assert.equal(await evaluate('document.querySelectorAll("[role=tooltip]").length'),0,'Touch must not leave hamburger or close tooltips.')
    assert.equal(await evaluate('document.body.style.position'), 'fixed')
    await tap('button[aria-label="Close navigation"]'); await until(`!document.querySelector('dialog[open]')`, 'Touch must close the drawer.')
    await sleep(650); assert.equal(await evaluate('document.querySelectorAll("[role=tooltip]").length'),0)
    assert.equal(await evaluate('document.body.style.position'), ''); assert.equal(await evaluate('window.scrollY'),scroll)
    await cdp('Emulation.setTouchEmulationEnabled', { enabled: false })
    await key('Tab'); await evaluate(`document.querySelector('button[aria-label="Open navigation"]').focus()`)
    await until(`document.querySelector('[role="tooltip"]')?.textContent==='Open navigation'`, 'Keyboard focus must expose the tooltip.')
    await key('Escape'); assert.equal(await evaluate('document.querySelectorAll("[role=tooltip]").length'),0)
    await key('Enter'); await until(`document.querySelector('#mobile-navigation-drawer[open]')`, 'Keyboard activation must open the drawer.')
    assert.ok(!(await evaluate(`[...document.querySelectorAll('[role=tooltip]')].some(t=>t.textContent==='Open navigation')`)), 'Activated trigger tooltip must dismiss.')
    await close()
    await navigate('/admin/profile', `document.querySelector('.profile-summary')`)
    await click('Edit profile'); await until(`document.querySelector('dialog[open] #profile-form')`, 'Profile dialog must open.')
    const before = await stableDialog('Profile 320px')
    await evaluate(`document.querySelector('.dialog-body').scrollTop=400`)
    assert.deepEqual(await stableDialog('Profile body scroll'),before,'Dialog must stay in place while the body scrolls.')
    await evaluate(`document.querySelector('#profile-emergencyContactRelationship').focus()`)
    assert.deepEqual(await stableDialog('Profile focus scroll'),before,'Focusing lower inputs must not move the modal.')
    for(let i=0;i<24;i++) {await key('Tab'); assert.ok(await evaluate(`!!document.activeElement.closest('dialog[open]')`))}
    await metrics(480); await stableDialog('Profile shortened viewport'); await metrics()
    await click('Save changes',true); await mutationReady(); await stableDialog('Pending profile')
    await key('Escape'); assert.equal(await evaluate(`document.querySelectorAll('dialog[open]').length`),1)
    reply(pending.res,null,409,'Profile changes rejected by the backend.');pending=undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Profile changes rejected')`,'Profile errors must toast inside the dialog.')
    await toastAlignment('Profile error'); await screenshot('overlay-profile-toast-320')
    await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
    await stableDialog('Profile 200% text'); await toastAlignment('Profile toast 200% text'); await screenshot('overlay-profile-text-200')
    await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
    for(const features of [[{name:'prefers-reduced-motion',value:'reduce'}],[{name:'forced-colors',value:'active'}]]) {await cdp('Emulation.setEmulatedMedia',{features});await stableDialog('Profile accessibility media');await toastAlignment('Toast accessibility media')}
    await cdp('Emulation.setEmulatedMedia',{features:[]});await evaluate(`document.documentElement.dataset.theme='dark'`);await screenshot('overlay-profile-dark')
    await clearToasts(); await close(); assert.equal(await evaluate(`document.body.style.position`),'')
    await navigate('/admin/members', `document.querySelector('.table-region tbody tr')`);await click('Add user');await until(`document.querySelector('dialog[open] #add-user-form')`,'Add user must open.')
    await stableDialog('Add user 320px');await metrics(480);await stableDialog('Add user shortened viewport');await close();await metrics()
    await navigate('/admin/bank-accounts', `document.querySelector('.table-region tbody tr')`);await click('Add bank account');await stableDialog('Bank details 320px')
    await fill('[name="bankName"]','Bank');await fill('[name="accountName"]','Cooperative');await fill('[name="accountNumber"]','0012345678');const bankBefore=await stableDialog('Bank form before review')
    await click('Review details',true);assert.deepEqual(await stableDialog('Bank review 320px'),bankBefore,'Switching form/review must not recenter the dialog.')
    await click('Create bank account',true);await mutationReady();reply(pending.res,null,409,'Bank account rejected.');pending=undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Bank account rejected')`,'Bank errors must appear.');await toastAlignment('Bank error');await clearToasts();await close()
    await until(`document.querySelector('.notification-count')?.textContent === '2'`, 'Mixed notification types must populate the unread count.')
    await evaluate(`document.querySelector('.notification-button').focus()`)
    await key('Enter')
    const openPanel = '.notification-popover:popover-open'
    await until(`document.querySelectorAll('${openPanel} .notification-row').length === 5`, 'The panel must display exactly five recent notifications.')
    assert.equal(await evaluate(`document.querySelectorAll('${openPanel} .notification-unread').length`), 1)
    assert.equal(await evaluate(`new Set([...document.querySelectorAll('${openPanel} .notification-type-icon svg')].map(icon => icon.getAttribute('class'))).size`), 3)
    assert.ok(await evaluate(`document.querySelector('${openPanel} .notification-type-icon').textContent.includes('Deposit submitted')`))
    assert.ok(await evaluate(`document.querySelector('${openPanel} .notification-list').textContent.includes('A deposit has been submitted for review.')`))
    assert.deepEqual(requests.findLast(request => request.path === '/api/notification/all' && request.query.count === '5')?.query,
      { page: '1', count: '5', by: 'created', order: 'desc' })
    const panelFit = async label => {
      const dimensions = await evaluate(`(()=>{const p=document.querySelector('${openPanel}'),s=p.querySelector('.notification-popover-content'),r=p.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight,overflow:s.scrollWidth-s.clientWidth,scroll:s.scrollHeight-s.clientHeight}})()`)
      assert.ok(dimensions.left >= 0 && dimensions.right <= dimensions.width && dimensions.bottom <= dimensions.height && dimensions.overflow <= 1 && dimensions.scroll > 0, `${label}: ${JSON.stringify(dimensions)}`)
    }
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('${openPanel}'),'::backdrop').backdropFilter`), 'blur(4px)')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await panelFit('Notifications desktop')
    assert.equal(await evaluate(`document.querySelector('${openPanel}').getBoundingClientRect().width`), 480)
    await screenshot('notification-popover-desktop')
    await metrics()
    await panelFit('Notifications 320px'); await screenshot('notification-popover-320')
    assert.ok(await evaluate(`(()=>{const panel=document.querySelector('${openPanel}'),link=panel.querySelector('header a'),body=panel.querySelector('.notification-popover-content'),top=link.getBoundingClientRect().top;body.scrollTop=body.scrollHeight;return body.scrollTop>0&&top===link.getBoundingClientRect().top})()`), 'See all must stay visible while the list scrolls.')
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features }); await panelFit('Notifications media mode')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await evaluate(`document.querySelector('${openPanel} .notification-popover-content').focus()`)
    await key('Escape')
    await until(`!document.querySelector('${openPanel}') && document.activeElement.matches('.notification-button')`, 'Escape must close the panel and restore bell focus.')
    await key('Enter')
    await until(`document.querySelector('${openPanel} header a')`, 'The bell panel must reopen.')
    await evaluate(`document.querySelector('${openPanel} header a').focus()`)
    await key('Enter')
    await until(`location.pathname === '/admin/notifications' && document.querySelectorAll('#product-main .notification-row').length === 10`, 'See all must open the paginated notifications page.')
    assert.equal(await evaluate(`!!document.querySelector('${openPanel}')`), false)
    assert.equal(await evaluate(`document.querySelector('#product-main .notification-row:nth-child(2) h3').textContent`), 'Account update 12', 'An older unread item must come ahead of newer read items across pages.')
    await layout('Notifications page 320px')
    await evaluate(`document.querySelector('#product-main .notification-row button').focus()`)
    await key('Enter')
    await until(`document.querySelector('.notification-count')?.textContent === '1' && document.querySelector('#product-main .notification-row:nth-child(2) h3').textContent === 'A Deposit has been Made' && !document.querySelector('#product-main .notification-row:nth-child(2) .notification-unread')`, 'The acknowledged item must stay visible below unread notifications even when history omits it.')
    await clearToasts()
    await evaluate(`document.querySelector('[aria-label="Notification pagination"] button:last-child').focus()`)
    await key('Enter')
    await until(`location.search === '?page=2' && document.querySelector('#product-main .pagination').textContent.includes('11–12 of 12')`, 'Paging must include the retained item and use the globally ordered history.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/notification/all' && request.query.all === 'true')?.query,
      { page: '1', count: '10', by: 'created', order: 'desc', all: 'true' })
    await navigate('/admin/transactions', `document.querySelector('.transactions-table tbody tr')`);await click('View');await until(`document.querySelector('dialog[open]')?.textContent.includes('fresh server details')`,'Payment details must load.')
    const paymentDialog = await stableDialog('Transaction details 320px')
    await fill('[data-transaction-status]', 'CONFIRMED')
    await until(`document.querySelectorAll('dialog[open]').length === 1 && document.querySelector('dialog[open] .dialog-footer').textContent.includes('Confirm payment')`, 'Payment review must use the original dialog.')
    assert.deepEqual(await stableDialog('Selected transaction status 320px'), paymentDialog)
    await click('Confirm payment',true);await mutationReady();reply(pending.res,null,409,'Payment review rejected.');pending=undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Payment review rejected')`,'The payment review toast must appear.');await toastAlignment('Payment review error');await screenshot('overlay-payment-toast-320')
    await clearToasts();await close();assert.equal(await evaluate('document.body.style.position'),'')
    const requestsBefore=requests.length
    await navigate('/design-system', `document.querySelector('.design-system-page')||document.querySelector('#components')`);await click('Review contribution');await stableDialog('Design system dialog');await close()
    assert.equal(requests.length,requestsBefore,'Design-system preview must not call account APIs.')
    console.log('Shared overlays passed: keyboard and touch dismissal, backdrop blur, scroll restoration, stable dialog and review sizing, notification history and unread ordering, 320px and shortened viewport, 200% text, dark, reduced motion and forced colours. Actual mobile keyboard, browser zoom controls and screen readers were not tested.')
  }
  if (uploadsOnly) {
    const imageBody = (await readFile(`${root}/public/brand/legacy-tree.png`)).toString('base64')
    ws.addEventListener('message', event => {
      const data = JSON.parse(event.data)
      if (data.method === 'Fetch.requestPaused') void cdp('Fetch.fulfillRequest', { requestId: data.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/png' }], body: imageBody })
    })
    await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://uploads.test/*' }] })
    await writeFile(`${directory}/avatar.png`, Buffer.from(imageBody, 'base64'))
    await writeFile(`${directory}/receipt.png`, Buffer.from(imageBody, 'base64'))
    await writeFile(`${directory}/invalid.exe`, 'invalid attachment')
    const selectFile = async (name, fileName) => {
      const document = await cdp('DOM.getDocument')
      const { nodeId } = await cdp('DOM.querySelector', { nodeId: document.root.nodeId, selector: `input[name="${name}"]` })
      await cdp('DOM.setFileInputFiles', { nodeId, files: [`${directory}/${fileName}`] })
    }
    const uploadReady = async () => { for (let i = 0; i < 150 && !pendingUpload; i++) await sleep(100); assert.ok(pendingUpload, 'Expected upload request.') }
    const releaseUpload = () => { const url = pendingUpload.uploaded.fileUrl; reply(pendingUpload.res, [pendingUpload.uploaded]); pendingUpload = undefined; return url }
    const uploads = () => requests.filter(request => request.path === '/api/util/upload').length
    const writes = () => requests.filter(request => ['POST', 'PUT'].includes(request.method)).length
    const toastText = message => `[...document.querySelectorAll('[data-sonner-toast]')].some(toast=>toast.textContent.includes(${JSON.stringify(message)}))`
    const clearToasts = async () => { await evaluate(`[...document.querySelectorAll('[data-close-button]')].forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed toasts must leave the DOM.'); await settle() }
    let uploadSeed
    const signIn = async role => {
      profile = role === 'Admin' ? administrator : member
      const session = { user: { ...profile, role }, accessToken: `upload-${role}`, refreshToken: 'upload-refresh', expiresAt: Date.now() + 3600000 }
      if (uploadSeed) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: uploadSeed })
      uploadSeed = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })).identifier
      return session
    }
    const adminSession = await signIn('Admin')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/admin/profile', `document.querySelector('.profile-summary')`)
    await click('Edit profile'); await until(`document.querySelector('#profile-form')`, 'Profile editor must open.')
    assert.ok(await evaluate(`(()=>{const circle=document.querySelector('.avatar-picker-trigger').getBoundingClientRect(),form=document.querySelector('#profile-form').getBoundingClientRect();return Math.abs(circle.x+circle.width/2-form.x-form.width/2)<1})()`), 'Avatar circle must be centered.')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 960, height: 900, deviceScaleFactor: 1, mobile: false })
    assert.equal(await evaluate(`Math.round(document.querySelector('dialog[open]').getBoundingClientRect().width)`), 720)
    await layout('Wider profile editor desktop')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false })
    assert.equal(await evaluate(`document.querySelectorAll('#profile-form input').length`), 18)
    assert.equal(await evaluate(`[...document.querySelectorAll('#profile-form input')].filter(input=>input.required).length`), 4)
    for (const [label, value] of Object.entries({ Occupation: 'Engineer', 'Next of kin': 'Family contact', 'Next of kin relationship': 'Sibling', 'Next of kin phone': '+234 800 000 0001', 'Emergency contact': 'Emergency person', 'Emergency contact phone': '+234 800 000 0002', 'Emergency contact relationship': 'Friend' })) await fillLabel(label, value)
    const beforeProfile = writes()
    await selectFile('avatar', 'avatar.png'); await uploadReady(); await until(`document.querySelector('#profile-form').textContent.includes('avatar.png')`, 'Avatar selection must be retained.')
    await layout('Expanded profile and avatar 320px'); await screenshot('profile-avatar-form-320')
    assert.deepEqual(pendingUpload.fields, ['files']); assert.match(pendingUpload.contentType, /^multipart\/form-data; boundary=/)
    assert.equal(writes(), beforeProfile + 1, 'Profile must wait for upload acknowledgement.')
    assert.equal(pending, undefined, 'Selecting an avatar must upload without saving the profile.')
    assert.ok(await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`), 'Save must wait for the selected avatar upload.')
    const passport = releaseUpload(); await until(`!document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`, 'Uploaded avatars must enable save.'); await click('Save changes', true); await mutationReady()
    assert.equal(pending.path, '/api/profile'); assert.equal(pending.body.passport, passport); assert.equal(pending.body.occupation, 'Engineer')
    await key('Escape'); assert.equal(await evaluate(`document.querySelectorAll('dialog[open]').length`), 1)
    const beforeDuplicate = writes(); await evaluate(`document.querySelector('#profile-form').requestSubmit()`); await sleep(100); assert.equal(writes(), beforeDuplicate)
    reply(pending.res, null, 409, 'Profile changes rejected by the backend.'); pending = undefined
    await until(toastText('Profile changes rejected by the backend.'), 'Backend profile error must appear verbatim in a toast.')
    assert.ok(await evaluate(`!!document.querySelector('[data-sonner-toast]').closest('dialog[open]')`), 'Error toast must be visible in the native modal top layer.')
    assert.equal(await evaluate(`document.querySelector('#profile-occupation').value`), 'Engineer')
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('legacy-wealth-session')).user.passport`), administrator.passport)
    await layout('Backend toast 320px'); await screenshot('profile-error-toast-320')
    assert.ok(await evaluate(`(()=>{const dialog=document.querySelector('dialog[open]');return dialog.scrollWidth-dialog.clientWidth<=1})()`), 'Toasts must fit inside the dialog without horizontal clipping.')
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout('Toast accessibility mode') }
    await cdp('Emulation.setEmulatedMedia', { features: [] }); await clearToasts()
    const profileUploadCount = uploads()
    await click('Save changes', true); await mutationReady(); assert.equal(uploads(), profileUploadCount, 'Retry must reuse the uploaded avatar.')
    profile = { ...administrator, ...pending.body }; reply(pending.res, profile); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('header img')?.getAttribute('src')===${JSON.stringify(passport)}`, 'Acknowledged avatar must update the top bar.')
    await until(toastText('Your profile has been updated.'), 'Success toast must survive closing the dialog.')
    const savedSession = await evaluate(`JSON.parse(localStorage.getItem('legacy-wealth-session'))`)
    assert.equal(savedSession.accessToken, adminSession.accessToken); assert.equal(savedSession.refreshToken, adminSession.refreshToken); assert.equal(savedSession.expiresAt, adminSession.expiresAt)
    await clearToasts()
    await navigate('/admin/members', `document.querySelector('.member-directory')`)
    assert.ok(await evaluate(`(()=>{const region=document.querySelector('.member-table'),cell=region.querySelector('td'),name=cell.querySelector('.cell-stack span'),avatar=cell.querySelector('.avatar');return region.scrollWidth>region.clientWidth&&getComputedStyle(cell).position==='static'&&getComputedStyle(name).whiteSpace==='nowrap'&&Math.round(avatar.getBoundingClientRect().width)===40})()`), 'Mobile user details must stay unbroken and scroll with the avatar.')
    const initialNameX = await evaluate(`document.querySelector('.member-table .member-identity').getBoundingClientRect().x`)
    await evaluate(`document.querySelector('.member-table').scrollLeft=120`)
    assert.ok(await evaluate(`document.querySelector('.member-table .member-identity').getBoundingClientRect().x`) < initialNameX)
    await evaluate(`document.querySelector('.member-table').scrollLeft=0`)
    await screenshot('mobile-users-table-320')
    await click('Add user'); await until(`document.querySelector('#add-user-form')`, 'Add user must open.')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 960, height: 900, deviceScaleFactor: 1, mobile: false })
    assert.equal(await evaluate(`Math.round(document.querySelector('dialog[open]').getBoundingClientRect().width)`), 720)
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false })
    for (const [label, value] of Object.entries({ 'First name': 'New', 'Last name': 'Member', 'Email address': 'new@example.com', 'Phone number': '+234 800 999 9999', Occupation: 'Designer', 'Next of kin': 'Family' })) await fillLabel(label, value)
    assert.equal(await evaluate(`document.querySelector('#add-user-form select')`), null, 'Creation must not offer unsupported administrator roles.')
    await selectFile('avatar', 'avatar.png'); await uploadReady(); assert.equal(pending, undefined, 'Add user selection must not create the account.'); releaseUpload()
    await until(`!document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`, 'User review must wait for its avatar upload.'); await click('Review user details', true)
    await layout('Add user review 320px'); await click('Create user', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/user'); assert.equal(pending.body.passport, passport); assert.equal(pending.body.role, undefined); assert.equal(pending.body.password, undefined)
    reply(pending.res, null, 409, 'Phone no already exists.'); pending = undefined
    await until(toastText('Phone no already exists.'), 'Backend user-creation error must be unchanged.')
    await clearToasts(); const createUploadCount = uploads()
    await click('Create user', true); await mutationReady(); assert.equal(uploads(), createUploadCount)
    const newUser = { ...member, ...pending.body, id: 99, dob: null, occupation: 'Designer' }; directoryUsers.unshift(newUser); reply(pending.res, newUser); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.member-directory').textContent.includes('new@example.com')`, 'Created user must be refreshed from the API.')
    await until(toastText('New Member has been created.'), 'User success toast must survive closing the form.')
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem('legacy-wealth-session')).user.id`), 1)
    await clearToasts()
    await navigate('/admin/transactions/new', `document.querySelector('[name="memberId"]')`)
    for (const [name, value] of Object.entries({ memberId: '42', bankAccountId: '3', amount: '0.01', period: '2026-11', depositedAt: '2026-11-18', note: 'Admin receipt' })) await fill(`[name="${name}"]`, value)
    await selectFile('receipt', 'receipt.png'); await uploadReady(); assert.equal(pending, undefined, 'Admin receipt selection must upload before payment creation.'); const adminReceipt = releaseUpload()
    await until(`document.querySelector('#product-main').textContent.includes('File uploaded. Ready to save.')`, 'Admin receipts must acknowledge before review.'); await click('Review transaction'); await click('Create transaction', true); await mutationReady()
    assert.equal(pending.body.attachmentUrl, adminReceipt); assert.equal(pending.body.amount, '1')
    const confirmed = { ...records[0], ...pending.body, id: 600, userId: 42, source: 'Admin', status: 'CONFIRMED', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T10:00:00Z', period: pending.body.period + 'T00:00:00Z' }; delete confirmed.memberId
    records.unshift(confirmed); reply(pending.res, confirmed); pending = undefined
    await until(`location.pathname==='/admin/transactions'`, 'Admin receipt submission must await acknowledgement.')
    await clearToasts()
    await signIn('user')
    await navigate('/user/transactions/new', `document.querySelector('[name="bankAccountId"]')`)
    for (const [name, value] of Object.entries({ bankAccountId: '3', amount: '92233720368547758.07', period: '2026-11', date: '2026-11-18', notes: 'Uploaded payment' })) await fill(`[name="${name}"]`, value)
    const beforeMissingReceipt = writes(); await click('Review transaction'); await until(`document.querySelector('input[name="receipt"]').getAttribute('aria-invalid')==='true'`, 'Member receipt must be required.'); assert.equal(writes(), beforeMissingReceipt)
    await selectFile('receipt', 'receipt.png'); await uploadReady(); await selectFile('receipt', 'invalid.exe')
    await until(`document.querySelector('#product-main').textContent.includes('Dismiss file error')`, 'Invalid file replacement must be reported.')
    assert.ok(await evaluate(`document.querySelector('#product-main').textContent.includes('receipt.png')`))
    await click('Dismiss file error and keep current file')
    reply(pendingUpload.res, null, 400, 'Receipt service refused this file.'); pendingUpload = undefined
    await until(toastText('Receipt service refused this file.'), 'Upload errors must be displayed verbatim.')
    assert.equal(pending, undefined, 'Upload errors must not submit a transaction.')
    await clearToasts(); await click('Retry upload'); await uploadReady(); const memberReceipt = releaseUpload()
    await until(`document.querySelector('#product-main').textContent.includes('File uploaded. Ready to save.')`, 'Member upload retry must acknowledge before review.'); await click('Review transaction'); await click('Submit transaction', true); await mutationReady()
    assert.equal(pending.body.attachmentUrl, memberReceipt); assert.equal(pending.body.amount, '9223372036854775807'); assert.equal(pending.body.userId, undefined)
    const paymentUploadCount = uploads(); reply(pending.res, null, 409, 'Payment already exists.'); pending = undefined
    await until(toastText('Payment already exists.'), 'Transaction error must preserve the server message.')
    await clearToasts(); await click('Submit transaction', true); await mutationReady(); assert.equal(uploads(), paymentUploadCount, 'A transaction retry must reuse the acknowledged receipt.')
    const submitted = { ...records[0], ...pending.body, id: 700, userId: 42, source: 'User', status: 'PENDING', reviewedById: null, reviewedBy: null, reviewedAt: null, period: pending.body.period + 'T00:00:00Z' }
    records.unshift(submitted); reply(pending.res, submitted); pending = undefined
    await until(`location.pathname==='/user/transactions'&&document.querySelector('.transaction-history')?.textContent.includes('Uploaded payment')`, 'Acknowledged member submission must load real history.')
    await until(toastText('Your payment has been submitted for review.'), 'Member success toast must survive navigation.')
    assert.equal(await evaluate(`document.querySelector('.local-transaction-drafts')`), null)
    await clearToasts()
    assert.ok(await evaluate(`(()=>{const region=document.querySelector('.transactions-table');return getComputedStyle(region).display!=='none'&&region.scrollWidth>region.clientWidth})()`), 'Mobile transactions must stay in a scrollable table.')
    await evaluate(`document.querySelector('.transactions-table').scrollLeft=200`)
    assert.ok(await evaluate(`document.querySelector('.transactions-table').scrollLeft>0`))
    await layout('Scrollable transaction table 320px'); await screenshot('mobile-transaction-table-320')
    await navigate('/user/profile', `document.querySelector('.profile-summary')`); await click('Edit profile')
    await selectFile('avatar', 'avatar.png'); await uploadReady()
    const cancelledUpload = pendingUpload; pendingUpload = undefined
    await click('Remove selected avatar', true)
    reply(cancelledUpload.res, [cancelledUpload.uploaded]); await sleep(150)
    assert.ok(!(await evaluate(`document.querySelector('#profile-form').textContent`)).includes('File uploaded. Ready to save.'), 'Removed selections must ignore late upload acknowledgements.')
    assert.ok(await evaluate(`!document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`))
    await selectFile('avatar', 'avatar.png'); await uploadReady()
    const replacedUpload = pendingUpload; pendingUpload = undefined
    await selectFile('avatar', 'receipt.png'); await uploadReady()
    reply(replacedUpload.res, [replacedUpload.uploaded]); const replacementUrl = releaseUpload()
    await until(`document.querySelector('#profile-form').textContent.includes('File uploaded. Ready to save.')`, 'Replacing a pending file must retain only the new acknowledgement.')
    assert.ok(replacementUrl.endsWith('/receipt.png'))
    await close()
    await navigate('/user/transactions/new', `document.querySelector('input[name="receipt"]')`)
    await selectFile('receipt', 'receipt.png'); await uploadReady()
    const signedOutUpload = pendingUpload; pendingUpload = undefined
    await evaluate(`document.querySelector('header button[aria-label="Sign out"]').focus()`); await key('Enter'); await until(`location.pathname==='/login'`, 'Sign-out must cancel the current upload scope.')
    reply(signedOutUpload.res, [signedOutUpload.uploaded]); await sleep(150)
    assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), null)
    const beforePreview = requests.length
    await navigate('/preview/admin/members', `document.querySelector('.member-directory')`); await click('Add user')
    await selectFile('avatar', 'avatar.png'); await close(); await navigate('/preview/user/transactions/new', `document.querySelector('[name="receipt"]')`); await selectFile('receipt', 'receipt.png')
    await sleep(200); assert.equal(requests.length, beforePreview, 'Previews must not upload or request account records.')
    console.log('Upload browser checks passed: immediate selection uploads before form writes, multipart files, avatars/contact fields, admin creation, member/admin receipts, pending-save guards, exact backend errors, upload retry and acknowledged URL reuse, modal/navigation persistence, 320px reflow, keyboard, media modes and preview isolation.')
  }

  if (detailsOnly) {
    const longDescription = 'November contribution with an attached receipt and an additional note for the administrator.'
    records[0].note = longDescription
    records[1].attachmentUrl = '/receipt-preview-test.pdf'
    records[2].attachmentUrl = null
    records[11].period = '2025-11-01T00:00:00Z'
    let detailsSeed
    const signIn = async role => {
      profile = role === 'Admin' ? administrator : member
      const session = { user: { ...profile, role }, accessToken: `details-${role}`, refreshToken: 'details-refresh', expiresAt: Date.now() + 3600000 }
      if (detailsSeed) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: detailsSeed })
      detailsSeed = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })).identifier
    }
    const clearToasts = async () => {
      await evaluate(`[...document.querySelectorAll('[data-close-button]')].forEach(button=>button.click())`)
      await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed toasts must leave the DOM.')
    }
    const status = () => evaluate(`[...document.querySelector('dialog[open] > .dialog-layout > .dialog-body > .transaction-details > .payment-details-grid').children].find(field=>field.querySelector('dt').textContent==='Status').querySelector('dd').textContent`)
    const targets = async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json())
    await signIn('Admin')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/admin/transactions', `document.querySelector('.transaction-history tbody tr')`)
    const adminStatsPath = '/api/admin/transaction/stats'
    const summaryText = `document.querySelector('.transaction-summary')?.textContent`
    await until(`${summaryText}?.includes('90,071,992,547,410.01')`, 'System-wide must display exact all-years stats.')
    assert.ok(await evaluate(`!${summaryText}.includes('Remaining for the year')`))
    assert.deepEqual(requests.findLast(request => request.path === adminStatsPath)?.query, {})
    failTransactionStats = true
    await fill('select[name=period]', '2026')
    await until(`document.querySelector('.transaction-summary [role=alert]')?.textContent === 'Transaction totals are temporarily unavailable.'`, 'System-wide errors must show the backend message.')
    await until(`document.querySelector('.transaction-history tbody tr')`, 'Summary errors must leave history usable.')
    await click('Try again')
    await until(`['420,000.01', '59,999.99', '8,800.06', '480,000.00'].every(value => ${summaryText}?.includes(value))`, 'Retry must display all four stats for the selected year.')
    assert.deepEqual(requests.findLast(request => request.path === adminStatsPath)?.query, { period: '2026' })
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 900, deviceScaleFactor: 1, mobile: false })
    await layout('Admin transaction summary 320px')
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
      await cdp('Emulation.setEmulatedMedia', { features })
      await layout('Admin transaction summary accessibility mode')
    }
    await cdp('Emulation.setEmulatedMedia', { features: [] })
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    assert.deepEqual(await evaluate(`(()=>{const note=document.querySelector('.transactions-table tbody tr:first-child span[title]');return [note.textContent,note.title]})()`),
      [longDescription.slice(0, 60).trimEnd() + '...', longDescription])
    assert.ok(await evaluate(`document.querySelector('.transactions-table tbody tr:nth-child(2)').textContent.includes('Payment 2')`))
    await click('View'); await until(`document.querySelector('dialog[open] .payment-details-grid')`, 'Transaction details must fetch fresh data.')
    assert.ok(await evaluate(`document.querySelector('dialog[open] .payment-details-grid').textContent.includes(${JSON.stringify(longDescription)})`))
    assert.equal(await evaluate(`Math.round(document.querySelector('dialog[open]').getBoundingClientRect().width)`), 720)
    assert.ok(await evaluate(`document.querySelector('dialog[open]').textContent.includes('member@example.com')`), 'The general admin transaction retains its member identity.')
    assert.ok(await evaluate(`document.querySelector('dialog[open]').textContent.includes('92,233,720,368,547,758.07')`))
    assert.equal(await status(), 'Pending')
    const receipt = await evaluate(`(()=>{const link=document.querySelector('dialog[open] .receipt-attachment');link.scrollIntoView({block:'center'});return{url:link.href,target:link.target,rel:link.rel}})()`)
    await until(`document.querySelector('dialog[open] .receipt-attachment img')?.naturalWidth>0`, 'The receipt must display a real thumbnail.')
    assert.equal(receipt.target, '_blank'); assert.ok(receipt.rel.includes('noopener') && receipt.rel.includes('noreferrer'))
    assert.equal(await evaluate(`document.querySelector('dialog[open] .receipt-attachment-preview').getBoundingClientRect().width`), 80)
    const beforeTargets = new Set((await targets()).map(target => target.id))
    await evaluate(`document.querySelector('dialog[open] .receipt-attachment').focus()`); await key('Enter')
    let newTarget
    for (let i = 0; i < 100; i++) { newTarget = (await targets()).find(target => !beforeTargets.has(target.id) && target.type === 'page'); if (newTarget?.url === receipt.url) break; await sleep(100) }
    assert.equal(newTarget?.url, receipt.url, 'Clicking the receipt thumbnail must open that image in a new tab.')
    await cdp('Target.closeTarget', { targetId: newTarget.id }); await cdp('Page.bringToFront')
    await layout('Transaction details desktop'); await screenshot('transaction-details-desktop')
    assert.ok(!(await evaluate(`document.querySelector('dialog[open]').textContent`)).includes('Transaction ID'), 'Details must omit database IDs.')
    assert.deepEqual(await evaluate(`[...document.querySelector('[data-transaction-status]').options].map(o=>o.textContent)`), ['Pending','Confirmed','Rejected'])
    const writesBeforeSelection = requests.filter(request => request.method === 'PUT').length
    assert.ok(await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`))
    await fill('[data-transaction-status]', 'REJECTED')
    await until(`document.querySelector('dialog[open] .dialog-footer button:last-child').textContent.trim() === 'Reject payment'`, 'The footer must reflect rejection.')
    await fill('[data-transaction-status]', 'CONFIRMED')
    await until(`document.querySelectorAll('dialog[open]').length === 1 && document.querySelector('[data-transaction-status]').value === 'CONFIRMED' && document.querySelector('dialog[open] .dialog-footer button:last-child').textContent.trim() === 'Confirm payment'`, 'The dropdown and the confirm action must stay in the original details dialog.')
    assert.equal(requests.filter(request => request.method === 'PUT').length, writesBeforeSelection)
    await click('Confirm payment', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/transaction/1'); assert.deepEqual(pending.body, { isAccepted: true })
    assert.equal(await status(), 'Pending', 'Status must remain pending before acknowledgement.')
    await key('Escape'); assert.equal(await evaluate(`document.querySelectorAll('dialog[open]').length`), 1)
    assert.equal(await evaluate(`document.querySelector('[data-transaction-status]').disabled`), true)
    const writesBeforeDuplicate = requests.filter(request => request.method === 'PUT').length
    await evaluate(`[...document.querySelectorAll('dialog[open]')].at(-1).querySelector('.dialog-footer button:last-child').click()`)
    await sleep(100); assert.equal(requests.filter(request => request.method === 'PUT').length, writesBeforeDuplicate)
    reply(pending.res, null, 409, 'Backend refused the status update.'); pending = undefined
    await until(`[...document.querySelectorAll('[data-sonner-toast]')].some(toast=>toast.textContent.includes('Backend refused the status update.'))`, 'Status errors must show the exact backend message.')
    assert.equal(await status(), 'Pending')
    assert.equal(await evaluate(`document.querySelector('[data-transaction-status]').value`), 'CONFIRMED')
    await clearToasts(); await click('Confirm payment', true); await mutationReady()
    Object.assign(records[0], { status: 'CONFIRMED', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T10:00:00Z' })
    reply(pending.res, records[0]); pending = undefined
    await until(`!document.querySelector('dialog[open]') && document.querySelector('.transaction-history tbody tr:first-child')?.textContent.includes('Confirmed')`, 'Acknowledged confirmation must close the dialog and refresh the row.')
    await until(`document.activeElement.matches('.transaction-history h2')`, 'Closing after review must return focus to the refreshed history.')
    await until(`${summaryText}?.includes('92,233,720,368,547,758.07')`, 'An acknowledged review must reload the system-wide summary.')
    assert.deepEqual(requests.findLast(request => request.path === adminStatsPath)?.query, { period: '2026' })
    await clearToasts()
    const beforePersonalStats = requests.length
    await fill('select[name=transactionView]', 'personal')
    await until(`${summaryText}?.includes('90,071,992,547,409.93')`, 'Personal must display the account stats.')
    assert.ok(requests.slice(beforePersonalStats).some(request => request.path === '/api/transaction/stats'))
    assert.ok(!requests.slice(beforePersonalStats).some(request => request.path === adminStatsPath))
    await navigate('/admin/members/42?status=PENDING', `document.querySelector('.transaction-history tbody tr')`)
    await click('View'); await until(`document.querySelector('dialog[open] .payment-details-grid')`, 'Member transactions must load scoped details.')
    assert.ok(!(await evaluate(`document.querySelector('dialog[open]').textContent`)).includes('member@example.com'), 'Scoped transaction details must omit the selected user identity.')
    assert.ok(await evaluate(`![...document.querySelectorAll('dialog[open] dt')].some(label=>label.textContent==='Member')`))
    await until(`document.querySelector('dialog[open] .receipt-attachment-preview > svg')`, 'A PDF receipt must keep a clickable document fallback.')
    assert.equal(await evaluate(`document.querySelector('dialog[open] .receipt-attachment').getAttribute('href')`), '/receipt-preview-test.pdf')
    await fill('[data-transaction-status]', 'REJECTED'); await until(`document.querySelectorAll('dialog[open]').length === 1 && document.querySelector('dialog[open] .dialog-footer').textContent.includes('Reject payment')`, 'Rejection must require the footer action in the original dialog.')
    assert.ok(!(await evaluate(`[...document.querySelectorAll('dialog[open]')].at(-1).textContent`)).includes('member@example.com'), 'Scoped status confirmation must also omit the selected user identity.')
    await click('Reject payment', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/user/42/transaction/2'); assert.deepEqual(pending.body, { isAccepted: false })
    Object.assign(records[1], { status: 'REJECTED', reviewedById: 1, reviewedBy: administrator, reviewedAt: '2026-11-19T10:00:00Z' })
    reply(pending.res, records[1]); pending = undefined
    await until(`!document.querySelector('dialog[open]')`, 'Acknowledged rejection must close the dialog.')
    await clearToasts()
    await navigate('/admin/members/42?status=REJECTED', `document.querySelector('.transaction-history tbody tr')`)
    await click('View'); await until(`document.querySelector('dialog[open] .payment-details-grid')`, 'The rejected payment must still be available in history.')
    assert.equal(await status(), 'Rejected')
    assert.equal(await evaluate(`!!document.querySelector('dialog[open] .transaction-review-actions')`), false)
    for (const width of [960, 600, 320]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await settle(); await layout(`Scoped transaction details ${width}px`)
    }
    await screenshot('transaction-details-scoped-320')
    await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
    await layout('Transaction details 200% text'); await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
    for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout('Transaction details accessibility mode') }
    await cdp('Emulation.setEmulatedMedia', { features: [] }); await evaluate(`document.documentElement.dataset.theme='dark'`); await layout('Transaction details dark mode'); await close()
    await signIn('user')
    await navigate('/user/transactions?sort=oldest&period=', `document.querySelector('.transaction-history tbody tr')`)
    await until(`document.querySelector('.transaction-summary')?.textContent.includes('90,071,992,547,409.93')`, 'The member summary must show exact all-years stats.')
    assert.ok(await evaluate(`document.querySelector('.transaction-summary').textContent.includes('7,800.05') && !document.querySelector('.transaction-summary').textContent.includes('Remaining for the year')`))
    assert.deepEqual(requests.findLast(request => request.path === '/api/transaction/stats')?.query, {})
    await click('View'); await until(`document.querySelector('dialog[open] .payment-details-grid')`, 'Members must load their own transaction details.')
    assert.equal(await status(), 'Pending')
    assert.equal(await evaluate(`!!document.querySelector('dialog[open] .transaction-review-actions')`), false, 'Member accounts must not receive administrator status controls.')
    await close()
    await evaluate(`[...document.querySelectorAll('.transactions-table tbody tr')].find(row=>row.textContent.includes('Payment 3')).querySelector('button').focus()`); await key('Enter')
    await until(`document.querySelector('dialog[open] .payment-details-grid')`, 'A transaction without a receipt must still open.')
    assert.equal(await evaluate(`!!document.querySelector('dialog[open] .receipt-attachment')`), false, 'Missing receipts must not create fake thumbnails or links.')
    await layout('Member details without a receipt 320px'); await close()
    const currentYear = new Date().getUTCFullYear()
    await navigate('/user/transactions', `document.querySelector('select[name=period]')?.value === ${JSON.stringify(String(currentYear))} && document.querySelector('.transaction-summary')?.textContent.includes('84,000.01')`)
    assert.deepEqual(requests.findLast(request => request.path === '/api/transaction/stats')?.query, { period: String(currentYear) })
    assert.equal(requests.findLast(request => request.path === '/api/transaction/all')?.query.period, String(currentYear))
    await navigate('/user/transactions?period=&page=2', `document.querySelector('.pagination')?.textContent.includes('11–12 of 12')`)
    assert.deepEqual(await evaluate(`[...document.querySelector('select[name=period]').options].map(option => [option.value, option.textContent])`),
      [['', 'All years'], ...Array.from({ length: currentYear - 2026 + 1 }, (_, index) => [String(2026 + index), String(2026 + index)])])
    await fill('select[name=period]', '2026')
    await until(`location.search === '?period=2026' && document.querySelector('.pagination')?.textContent.includes('1–10 of 11')`, 'A payment year must reset pagination and load that year’s results.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/transaction/all')?.query, {
      page: '1', count: '10', by: 'created', order: 'desc', period: '2026', from: '2026-01-01', to: '2026-12-31',
    })
    await until(`document.querySelector('.transaction-summary')?.textContent.includes('84,000.01')`, 'The summary must load the selected year’s totals.')
    assert.ok(await evaluate(`['1,200.02', '16,000.02', '100,000.03'].every(value => document.querySelector('.transaction-summary').textContent.includes(value))`))
    assert.deepEqual(requests.findLast(request => request.path === '/api/transaction/stats')?.query, { period: '2026' })
    await layout('Transaction year filter 320px')
    const statsRequestCount = requests.filter(request => request.path === '/api/transaction/stats').length
    await click('Next')
    await until(`location.search === '?period=2026&page=2' && document.querySelector('.pagination')?.textContent.includes('11–11 of 11')`, 'The year must persist on subsequent pages.')
    assert.equal(requests.findLast(request => request.path === '/api/transaction/all')?.query.period, '2026')
    assert.equal(requests.filter(request => request.path === '/api/transaction/stats').length, statsRequestCount, 'Changing pages must keep the current summary.')
    failTransactionStats = true
    await fill('select[name=period]', '')
    await until(`location.search === '?period=' && document.querySelector('.pagination')?.textContent.includes('1–10 of 12')`, 'An explicit All years filter must return transactions from all years.')
    assert.equal(requests.findLast(request => request.path === '/api/transaction/all')?.query.period, undefined)
    await until(`document.querySelector('.transaction-summary [role=alert]')?.textContent === 'Transaction totals are temporarily unavailable.'`, 'Summary errors must keep the history usable and show the backend message.')
    await click('Try again')
    await until(`document.querySelector('.transaction-summary')?.textContent.includes('90,071,992,547,409.93')`, 'Retry must reload the all-years summary.')
    assert.deepEqual(requests.findLast(request => request.path === '/api/transaction/stats')?.query, {})
    await click('Clear filters')
    await until(`location.search === '' && document.querySelector('select[name=period]').value === ${JSON.stringify(String(currentYear))}`, 'Clearing the filters must restore the member’s default year.')
    const writesBeforeCancel = requests.filter(request => request.method === 'POST').length
    await navigate('/user/transactions/new', `document.querySelector('#product-main form button.ui-button-danger[type="button"]')`)
    assert.equal(await evaluate(`document.querySelector('#product-main form button.ui-button-danger').textContent.trim()`), 'Cancel')
    await layout('Member transaction cancel 320px')
    await evaluate(`document.querySelector('#product-main form button.ui-button-danger').focus()`)
    await key('Enter')
    await until(`location.pathname === '/user/transactions' && !document.querySelector('dialog[open]')`, 'Cancel must return to Transactions without opening review.')
    assert.equal(requests.filter(request => request.method === 'POST').length, writesBeforeCancel)
    const beforePreview = requests.length
    await navigate('/preview/admin/transactions', `document.querySelector('.transaction-history')`); await sleep(200); assert.equal(requests.length, beforePreview)
    console.log('Transaction details browser checks passed: wide responsive dialogs, actual thumbnail/new-tab opening, PDF/missing receipt handling, scoped identity omission, confirmed/rejected acknowledgements, exact backend error toasts, duplicate/busy guards, member permissions, keyboard, 320px/text/media checks and preview isolation. Live API/S3, actual browser zoom and screen readers were not tested.')
  }

  if (bankSettingsOnly) {
    let seed
    const signIn = async role => {
      profile = role === 'Admin' ? administrator : member
      const session = { user: { ...profile, role }, accessToken: 'bank-settings-' + role, refreshToken: 'test-refresh', expiresAt: Date.now() + 3600000 }
      if (seed) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: seed })
      seed = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('legacy-wealth-session',${JSON.stringify(JSON.stringify(session))});localStorage.setItem('legacy-wealth-theme','light')` })).identifier
    }
    await signIn('Admin')
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false })
    await navigate('/admin/bank-accounts', `document.querySelectorAll('.table-region tbody tr').length===10`)
    await click('Next'); await until(`document.querySelector('.pagination')?.textContent.includes('11–12 of 12')`, 'Bank accounts must use server pagination.')
    await click('Previous'); await until(`document.querySelector('.pagination')?.textContent.includes('1–10 of 12')`, 'Bank pagination must return to page one.')
    failRead = true; await click('Refresh'); await until(`document.querySelector('#product-main').textContent.includes('Showing the last loaded results')`, 'Failed bank refresh must retain results.')
    await click('Try again'); await until(`!document.querySelector('#product-main').textContent.includes('Showing the last loaded results')`, 'Bank refresh must recover.')
    await evaluate(`document.querySelectorAll('[data-sonner-toast] [data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Add bank account'); await until(`document.querySelector('dialog[open] #bank-account-form')`, 'Bank creation form must open.')
    await click('Review details', true); await until(`document.querySelector('#bank-account-form [aria-invalid="true"]')===document.activeElement`, 'Invalid bank fields must receive focus.')
    await fillLabel('Bank name', 'New bank'); await fillLabel('Account name', 'Cooperative account'); await fillLabel('Account number', '0001234567')
    await click('Review details', true); await until(`document.querySelector('dialog[open] dl')`, 'Bank creation needs review.')
    await click('Create bank account', true); await mutationReady()
    assert.equal(pending.path, '/api/admin/bank'); assert.deepEqual(pending.body, { bankName: 'New bank', accountName: 'Cooperative account', accountNumber: '0001234567' })
    await key('Escape'); assert.ok(await evaluate(`!!document.querySelector('dialog[open]')`), 'Pending bank creation must block Escape.')
    const before = requests.filter(request => request.method === 'POST' && request.path === '/api/admin/bank').length
    await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').click()`)
    assert.equal(requests.filter(request => request.method === 'POST' && request.path === '/api/admin/bank').length, before)
    reply(pending.res, null, 409, 'Bank Account Already Exist'); pending = undefined
    await until(`document.querySelector('[data-sonner-toast]')?.textContent.includes('Bank Account Already Exist')`, 'Backend bank errors must remain unchanged.')
    assert.ok(await evaluate(`document.querySelector('dialog[open] dl').textContent.includes('0001234567')`), 'Failed bank writes must retain leading zeros.')
    await evaluate(`document.querySelectorAll('[data-sonner-toast] [data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
    await click('Create bank account', true); await mutationReady()
    const created = { ...pending.body, id: 99, isActive: true }; bankRows.unshift(created); reply(pending.res, created); pending = undefined
    await until(`!document.querySelector('dialog[open]')&&document.querySelector('.table-region tbody')?.textContent.includes('0001234567')`, 'Acknowledged banks must refresh the list.')
    for (const width of [960, 600, 320]) { await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await layout('Bank list ' + width) }
    await screenshot('bank-accounts-connected-320')
    for (const role of ['user', 'Admin']) {
      await signIn(role)
      const base = role === 'user' ? '/user' : '/admin'
      await navigate(base + '/settings', `document.querySelector('input[name="oldPassword"]')`)
      assert.ok(await evaluate(`!!document.querySelector('header button[aria-label="Sign out"]')`))
      assert.equal(await evaluate(`document.querySelector('footer').textContent.includes('Sign out')`), false)
      const visibility = await evaluate(`(()=>{const input=document.querySelector('input[name="oldPassword"]'),button=document.querySelector('button[aria-label="Show current password"]'),i=input.getBoundingClientRect(),b=button.getBoundingClientRect();return{inside:b.left>=i.left&&b.right<=i.right&&b.top>=i.top&&b.bottom<=i.bottom,width:b.width,height:b.height}})()`)
      assert.ok(visibility.inside && visibility.width >= 44 && visibility.height >= 44, 'Password visibility controls must stay within the field with full targets.')
      await click('Update password'); await until(`document.activeElement.name==='oldPassword'`, 'Password validation must focus the first field.')
      await fill('input[name="oldPassword"]', ' old password '); await fill('input[name="newPassword"]', ' new password '); await fill('input[name="confirmPassword"]', 'different')
      await click('Update password'); await until(`document.activeElement.name==='confirmPassword'`, 'Password mismatch must receive focus.')
      await fill('input[name="confirmPassword"]', ' new password ')
      await click('Update password'); await mutationReady()
      assert.equal(pending.path, '/api/setting/password'); assert.deepEqual(pending.body, { oldPassword: ' old password ', newPassword: ' new password ' })
      const writes = requests.filter(request => request.path === '/api/setting/password').length
      await evaluate(`document.querySelector('input[name="oldPassword"]').closest('form').querySelector('button[type="submit"]').click()`)
      assert.equal(requests.filter(request => request.path === '/api/setting/password').length, writes)
      reply(pending.res, null, 400, 'Incorrect Password'); pending = undefined
      await until(`!document.querySelector('form[aria-busy="true"]')`, 'Password errors must release the form.')
      assert.equal(await evaluate(`document.querySelector('input[name="oldPassword"]').value`), ' old password ')
      await evaluate(`document.querySelectorAll('[data-sonner-toast] [data-close-button]').forEach(button=>button.click())`); await until(`!document.querySelector('[data-sonner-toast]')`, 'Dismissed notices must leave the DOM.'); await settle()
      await click('Update password'); await mutationReady(); reply(pending.res, null); pending = undefined
      await until(`document.querySelector('input[name="newPassword"]').value===''`, 'Acknowledged password change must clear credentials.')
      assert.equal(await evaluate(`JSON.parse(localStorage.getItem('legacy-wealth-session')).accessToken`), 'bank-settings-' + role)
      for (const width of [960, 600, 320]) { await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await layout(role + ' settings ' + width) }
      await evaluate(`window.fontSizes=[...document.querySelectorAll('body *')].map(e=>[e,e.style.fontSize,parseFloat(getComputedStyle(e).fontSize)]);for(const[e,,size]of window.fontSizes)e.style.fontSize=(size*2)+'px'`)
      await layout(role + ' settings 200% text'); await evaluate(`for(const[e,size]of window.fontSizes)e.style.fontSize=size`)
      for (const features of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) { await cdp('Emulation.setEmulatedMedia', { features }); await layout(role + ' settings media') }
      await cdp('Emulation.setEmulatedMedia', { features: [] }); await evaluate(`document.documentElement.dataset.theme='dark'`); await layout(role + ' settings dark')
      const accountActions = await evaluate(`(()=>{const actions=document.querySelector('.settings-account-actions'),button=actions.querySelector('.settings-sign-out'),r=actions.getBoundingClientRect(),b=button.getBoundingClientRect();return{right:Math.abs(r.right-b.right)<1,danger:button.classList.contains('ui-button-danger'),roleIcon:!!actions.parentElement.querySelector('.detail-list dd svg')}})()`)
      assert.ok(accountActions.right && accountActions.danger && accountActions.roleIcon, 'Settings sign-out must align right with danger styling and a role icon.')
      await evaluate(`document.querySelector('.settings-account-actions').scrollIntoView({block:'center'})`)
      await screenshot(role + '-settings-password-320')
      await click('Sign out'); await until(`location.pathname==='/login'`, 'Settings sign-out must return to login.')
      assert.equal(await evaluate(`localStorage.getItem('legacy-wealth-session')`), null)
      await signIn(role)
      await navigate(base + '/home', `document.querySelector('header button[aria-label="Sign out"]')`)
      await evaluate(`document.querySelector('header button[aria-label="Sign out"]').focus()`); await key('Enter')
      await until(`location.pathname==='/login'`, 'Top-bar keyboard sign-out must return to login.')
    }
    await writeFile(directory + '/payment-receipt.png', await readFile(root + '/public/brand/legacy-tree.png'))
    for (const role of ['user', 'Admin']) {
      await signIn(role)
      const base = role === 'user' ? '/user' : '/admin'
      await navigate(base + '/transactions/new', `document.querySelector('select[name="bankAccountId"]:not(:disabled)')`)
      assert.equal(await evaluate(`document.querySelector('input[name="bankAccountId"]')`), null)
      if (role === 'Admin') {
        await until(`document.querySelector('select[name="memberId"]:not(:disabled)')`, 'Admin member lookup must load.')
        assert.equal(await evaluate(`document.querySelector('input[name="memberId"]')`), null)
        await fill('select[name="memberId"]', '42')
      } else assert.equal(await evaluate(`document.querySelector('[name="memberId"]')`), null)
      await fill('select[name="bankAccountId"]', '3'); await fill('input[name="amount"]', '80000.01')
      assert.ok(await evaluate(`document.querySelector('#product-main').textContent.includes('Cooperative account · 0012345678')`))
      for (const width of [960, 600, 320]) { await cdp('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await layout(role + ' payment selectors ' + width) }
      await screenshot(role + '-payment-selectors-320')
      if (role === 'user') {
        const document = await cdp('DOM.getDocument'), result = await cdp('DOM.querySelector', { nodeId: document.root.nodeId, selector: 'input[name="receipt"]' })
        await cdp('DOM.setFileInputFiles', { nodeId: result.nodeId, files: [directory + '/payment-receipt.png'] })
        await until(`document.querySelector('#product-main').textContent.includes('File uploaded. Ready to save.')`, 'Receipt selection must finish upload before review.')
      }
      await click('Review transaction'); await until(`document.querySelector('dialog[open] dl')`, 'Selected payment must enter review.')
      assert.ok(await evaluate(`document.querySelector('dialog[open] dl').textContent.includes('Test bank · Cooperative account · 0012345678')`))
      assert.ok(!(await evaluate(`document.querySelector('dialog[open] dl').textContent`)).includes('Member ID'))
      await click(role === 'user' ? 'Submit transaction' : 'Create transaction', true); await mutationReady()
      assert.equal(pending.body.bankAccountId, 3); assert.equal(pending.body.amount, '8000001')
      if (role === 'Admin') assert.equal(pending.body.memberId, 42)
      else assert.equal(pending.body.memberId, undefined)
      const created = { ...records[0], ...pending.body, id: role === 'user' ? 601 : 602, userId: 42, status: role === 'user' ? 'PENDING' : 'CONFIRMED', source: role === 'user' ? 'User' : 'Admin', attachmentUrl: pending.body.attachmentUrl ?? null, period: pending.body.period + 'T00:00:00Z', reviewedById: role === 'user' ? null : 1, reviewedBy: role === 'user' ? null : administrator, reviewedAt: role === 'user' ? null : '2026-11-19T10:00:00Z' }
      delete created.memberId; records.unshift(created); reply(pending.res, created); pending = undefined
      await until(`location.pathname===${JSON.stringify(base + '/transactions')}`, 'Acknowledged selected payment must return to history.')
    }
    const beforePreview = requests.length
    await navigate('/preview/admin/bank-accounts', `document.querySelector('#product-main')?.textContent.includes('Bank account layout preview')`)
    await click('Add bank account'); await fillLabel('Bank name', 'Preview bank'); await fillLabel('Account name', 'Preview account'); await fillLabel('Account number', '0012345678'); await click('Review details', true)
    assert.ok(await evaluate(`document.querySelector('dialog[open] .dialog-footer button:last-child').disabled`)); await close()
    await navigate('/preview/user/settings', `document.querySelector('input[name="oldPassword"]')`)
    assert.ok(await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent.trim()==='Update password').disabled`))
    for (const path of ['/preview/user/transactions/new', '/preview/admin/transactions/new']) { await navigate(path, `document.querySelector('select[name="bankAccountId"]')`); assert.ok(await evaluate(`document.querySelector('select[name="bankAccountId"]').disabled`)) }
    await sleep(200); assert.equal(requests.length, beforePreview)
    console.log('Bank/password browser checks passed: pagination, creation review/acknowledgement, leading zeros, retries, pending guards, password confirmation/body/session retention, Settings sign-out, preview isolation, keyboard focus, 320px/text/themes/media. Live backend, browser zoom controls and screen readers were not tested.')
  }

} catch (error) {
  console.error('Browser failure state:', await failureState().catch(() => 'Browser state unavailable'))
  throw error
} finally {
  if (pendingUpload) reply(pendingUpload.res, null, 409)
  if (pending) reply(pending.res, null, 409)
  ws?.close(); chrome.kill('SIGTERM'); await server.close()
  await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
}
