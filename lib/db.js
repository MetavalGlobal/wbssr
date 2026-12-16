import mysql from 'mysql2/promise'
import crypto from 'node:crypto'
import { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_PORT } from '../config/env.js'

export const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  port: DB_PORT,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
})

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')
  return { salt, hash }
}

function verifyPassword(password, salt, hash) {
  try {
    const key = crypto.scryptSync(password, salt, 64).toString('hex')
    return crypto.timingSafeEqual(Buffer.from(key, 'utf8'), Buffer.from(hash, 'utf8'))
  } catch {
    return false
  }
}

/**
 * Initializes database schema and seeds initial data if tables are empty.
 */
export async function initDatabase() {
  const conn = await pool.getConnection()
  try {
    // 1. Admins Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(64) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        salt VARCHAR(64) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)

    // 2. News & Events Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS news_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(128) UNIQUE NOT NULL,
        category VARCHAR(64) NOT NULL,
        title VARCHAR(255) NOT NULL,
        excerpt TEXT NOT NULL,
        content LONGTEXT NOT NULL,
        image VARCHAR(255) DEFAULT 'calibration-lab',
        author VARCHAR(128) DEFAULT 'W&B Instruments',
        event_date DATE DEFAULT NULL,
        is_published TINYINT(1) DEFAULT 1,
        meta_title VARCHAR(255) DEFAULT NULL,
        meta_description TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_category (category),
        INDEX idx_published (is_published)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)

    // 3. Blog Posts Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS blog_posts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(128) UNIQUE NOT NULL,
        category VARCHAR(64) NOT NULL,
        title VARCHAR(255) NOT NULL,
        excerpt TEXT NOT NULL,
        content LONGTEXT NOT NULL,
        image VARCHAR(255) DEFAULT 'pipes',
        author VARCHAR(128) DEFAULT 'Technical Team',
        reading_time VARCHAR(32) DEFAULT '5 min read',
        is_published TINYINT(1) DEFAULT 1,
        meta_title VARCHAR(255) DEFAULT NULL,
        meta_description TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_category (category),
        INDEX idx_published (is_published)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)

    // 4. Job Postings Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS job_postings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(128) UNIQUE NOT NULL,
        title VARCHAR(255) NOT NULL,
        department VARCHAR(64) NOT NULL,
        location VARCHAR(128) NOT NULL DEFAULT 'Kilsyth, Melbourne VIC',
        type VARCHAR(64) NOT NULL DEFAULT 'Full-time',
        experience VARCHAR(128) DEFAULT '3+ years experience',
        description LONGTEXT NOT NULL,
        requirements LONGTEXT DEFAULT NULL,
        benefits LONGTEXT DEFAULT NULL,
        is_active TINYINT(1) DEFAULT 1,
        closing_date DATE DEFAULT NULL,
        meta_title VARCHAR(255) DEFAULT NULL,
        meta_description TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_active (is_active),
        INDEX idx_department (department)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)

    // 5. Job Applications (Candidate Leads) Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS job_applications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ref VARCHAR(64) UNIQUE NOT NULL,
        role VARCHAR(255) NOT NULL,
        area VARCHAR(100) NOT NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(64) DEFAULT NULL,
        message TEXT NOT NULL,
        resume_filename VARCHAR(255) DEFAULT NULL,
        resume_original_name VARCHAR(255) DEFAULT NULL,
        resume_size INT DEFAULT NULL,
        resume_mime VARCHAR(100) DEFAULT NULL,
        status ENUM('new', 'reviewing', 'shortlisted', 'rejected') DEFAULT 'new',
        ip VARCHAR(64) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_status (status),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `)

    // 6. Seed default admin if none exists
    const [adminRows] = await conn.query('SELECT id FROM admins LIMIT 1')
    if (adminRows.length === 0) {
      const { salt, hash } = hashPassword('Admin123*')
      await conn.query(
        'INSERT INTO admins (username, password_hash, salt) VALUES (?, ?, ?)',
        ['admin', hash, salt]
      )
      console.log('[db] Initialized default admin: username=admin, password=Admin123*')
    }

    // 6. Seed initial News & Events if empty
    const [newsRows] = await conn.query('SELECT id FROM news_events LIMIT 1')
    if (newsRows.length === 0) {
      await conn.query(`
        INSERT INTO news_events (slug, category, title, excerpt, content, image, author, event_date, is_published, meta_title, meta_description)
        VALUES 
        (
          'accredited-calibration-expansion-melbourne',
          'announcement',
          'W&B Instruments Expands Traceable Calibration Facilities in Victoria',
          'Our Kilsyth calibration workshop expands laboratory and on-site testing for precision temperature, pressure, and humidity instrumentation.',
          'W&B Instruments continues to expand its accredited calibration capabilities from its purpose-built workshop in Kilsyth, Victoria.\n\nWith over three decades of instrumentation service across Australia, our facility provides traceable calibration for infrared pyrometers, RTD temperature probes, pressure gauges, and environmental loggers.\n\nOur pre-delivery testing guarantees that every instrument is verified against national measurement standards before arriving on site.',
          'calibration-lab',
          'Jonathan Wolfe',
          '2024-05-10',
          1,
          'Calibration Facility Expansion in Melbourne | W&B Instruments',
          'W&B Instruments expands Kilsyth calibration laboratory for precision temperature and pressure testing.'
        ),
        (
          'sensortherm-high-speed-pyrometers-launch',
          'launch',
          'High-Speed Digital Pyrometers Introduced for Metal and Glass Processing',
          'Sensortherm next-generation infrared pyrometers deliver millisecond response times and precision optics for demanding thermal manufacturing.',
          'W&B Instruments is proud to introduce the latest series of stationary and portable digital pyrometers from Sensortherm.\n\nEngineered specifically for metallurgy, induction heating, laser processing, and glass forming, these instruments provide spectral response profiles optimized for high-temperature and reflective surfaces.\n\nFull technical support, configuration, and calibration services are available directly through our engineering team.',
          'ir-temperature',
          'Technical Engineering',
          '2024-06-18',
          1,
          'Sensortherm Digital Pyrometers Launch | W&B Instruments',
          'Next-gen Sensortherm infrared pyrometers for industrial metallurgy and glass manufacturing.'
        ),
        (
          'annual-industry-instrumentation-expo',
          'exhibition',
          'W&B Instruments to Showcase Advanced Process Sensors at Industry Expo',
          'Join our technical specialists to experience live demonstrations of non-contact infrared pyrometry, digital displays, and signal conditioners.',
          'W&B Instruments will be presenting leading European instrumentation at the upcoming National Manufacturing & Processing Conference.\n\nVisitors to our stand can inspect dry-block calibrators from Giussani, environmental stations from Senseca (Delta OHM), and modular signal transmitters from Status Instruments.\n\nTechnical representatives will be available throughout the event to discuss custom sensing solutions and application requirements.',
          'hero',
          'W&B Events',
          '2024-08-05',
          1,
          'Manufacturing & Processing Expo | W&B Instruments',
          'Live demonstrations of process instrumentation and calibration equipment.'
        )
      `)
      console.log('[db] Seeded initial News & Events records')
    }

    // 7. Seed initial Blog Posts if empty
    const [blogRows] = await conn.query('SELECT id FROM blog_posts LIMIT 1')
    if (blogRows.length === 0) {
      await conn.query(`
        INSERT INTO blog_posts (slug, category, title, excerpt, content, image, author, reading_time, is_published, meta_title, meta_description)
        VALUES
        (
          'rtd-vs-thermocouple-vs-infrared-selection-guide',
          'guides',
          'Selecting the Right Temperature Sensor: RTD vs Thermocouple vs Infrared',
          'A comprehensive engineering comparison of temperature sensing technologies, operating limits, and application considerations in industrial processes.',
          'Accurate temperature measurement is fundamental to process safety, product quality, and energy efficiency across industrial manufacturing. When specifying temperature sensors, engineers primarily choose between three core technologies: Resistance Temperature Detectors (RTDs), Thermocouples, and Non-contact Infrared Pyrometers.\n\n### 1. Resistance Temperature Detectors (RTDs)\nRTDs operate on the principle that the electrical resistance of pure metals (typically platinum, Pt100 or Pt1000) increases predictably with temperature. They offer outstanding accuracy (±0.1°C to ±0.3°C), excellent long-term stability, and high repeatability over the -200°C to +600°C range.\n\n### 2. Thermocouples\nThermocouples generate a millivolt thermoelectric signal (Seebeck effect) at the junction of two dissimilar metals. They are the workhorses of heavy industry due to their mechanical ruggedness, fast response time, and broad temperature ranges extending beyond 1700°C (Types K, N, R, S, B).\n\n### 3. Non-contact Infrared Pyrometry\nFor targets that are moving, extremely hot, electrically live, or enclosed in vacuum furnaces, contact probes are impractical. Infrared pyrometers measure emitted thermal radiation with millisecond response times without disturbing the workpiece.\n\nContact our team at W&B Instruments to review your application specifications.',
          'pipes',
          'Senior Instrumentation Specialist',
          '6 min read',
          1,
          'RTD vs Thermocouple vs Infrared Guide | W&B Instruments',
          'How to select the right temperature measurement technology for industrial environments.'
        ),
        (
          'traceable-calibration-iso-9001-compliance',
          'calibration',
          'Why Traceable Calibration is Crucial for ISO 9001 Quality Assurance',
          'Understanding calibration hierarchy, measurement uncertainty, and how annual verification protects your process repeatability.',
          'In modern process plants, sensor drift is inevitable due to thermal cycling, chemical exposure, and mechanical vibration. Even a minor calibration offset of 2°C or 5 kPa can result in off-spec production batches or safety compliance failures.\n\n### The Calibration Hierarchy\nTraceability requires an unbroken chain of comparisons, all with stated uncertainties, leading back to primary national measurement standards. At W&B Instruments, our testing laboratory maintains calibrated reference standards cross-verified against accredited metrology laboratories.\n\n### In-House vs On-Site Calibration\nDepending on process constraints, W&B Instruments provides both workshop calibration (in Kilsyth, Victoria) and on-site calibration using portable dry-block calibrators, blackbody sources, and digital pressure indicators.',
          'macro',
          'Quality & Calibration Manager',
          '5 min read',
          1,
          'Traceable Calibration & ISO 9001 Compliance | W&B Instruments',
          'Essential principles of traceable instrument calibration and quality verification.'
        )
      `)
      console.log('[db] Seeded initial Blog Posts')
    }

    // 8. Seed initial Job Postings if empty
    const [jobRows] = await conn.query('SELECT id FROM job_postings LIMIT 1')
    if (jobRows.length === 0) {
      await conn.query(`
        INSERT INTO job_postings (slug, title, department, location, type, experience, description, requirements, benefits, is_active, closing_date, meta_title, meta_description)
        VALUES
        (
          'senior-calibration-technician-melbourne',
          'Senior Calibration & Instrumentation Technician',
          'calibration',
          'Kilsyth, Melbourne VIC',
          'Full-time',
          '4+ years instrumentation / calibration experience',
          'We are seeking an experienced Calibration Technician to join our team in Kilsyth. You will perform laboratory and on-site testing, traceable calibration, and verification of temperature, pressure, and humidity instruments.',
          '- Relevant qualification in electrical engineering, instrumentation, or applied physics.\n- Proven hands-on experience with temperature baths, dry-block calibrators, and electrical transmitters.\n- Familiarity with ISO 9001 quality management procedures and measurement uncertainty calculations.\n- Valid Australian driver license for customer site visits.',
          '- Competitive remuneration package with annual review.\n- Modern workshop environment with top-tier European test equipment.\n- Ongoing professional development and training.\n- Supportive, collaborative team culture.',
          1,
          '2026-12-31',
          'Senior Calibration Technician Job in Melbourne | W&B Instruments',
          'Join W&B Instruments as a Senior Calibration Technician in Kilsyth, Victoria.'
        ),
        (
          'technical-sales-engineer-instrumentation',
          'Technical Sales & Applications Engineer',
          'sales',
          'Melbourne VIC / Hybrid',
          'Full-time',
          '3+ years B2B industrial sales',
          'Work directly with Australian manufacturers, universities, and research institutes to specify and supply high-precision instrumentation solutions from our partner brands (Sensortherm, Status Instruments, Senseca, Giussani).',
          '- Engineering or technical background with strong interpersonal communication skills.\n- Experience in industrial process instrumentation (temperature, pressure, signal conditioning, flow).\n- Ability to interpret customer technical requirements and prepare detailed proposals.\n- Self-motivated and customer-focused approach.',
          '- Competitive base salary + performance incentive bonuses.\n- Company vehicle / travel allowance.\n- Work with world-leading European sensor technologies.\n- Flexible hybrid working arrangements.',
          1,
          '2026-12-31',
          'Technical Sales Engineer Careers | W&B Instruments',
          'Exciting career opportunity for an experienced Technical Sales Engineer in Melbourne.'
        )
      `)
      console.log('[db] Seeded initial Job Postings')
    }

    console.log('[db] MySQL database initialized successfully')
  } catch (err) {
    console.error('[db] Initialization error:', err)
    throw err
  } finally {
    conn.release()
  }
}

/**
 * Slug generator utility
 */
export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * ADMIN QUERIES
 */
async function getAdminByUsername(username) {
  const [rows] = await pool.query('SELECT * FROM admins WHERE username = ? LIMIT 1', [username])
  return rows[0] || null
}

export async function verifyAdminCredentials(username, password) {
  const admin = await getAdminByUsername(username)
  if (!admin) return null
  const isValid = verifyPassword(password, admin.salt, admin.password_hash)
  return isValid ? admin : null
}

/**
 * NEWS & EVENTS CRUD
 */
export async function getAllNewsEvents({ publishedOnly = true, category = null, limit = null, offset = 0 } = {}) {
  let sql = 'SELECT * FROM news_events WHERE 1=1'
  const params = []
  if (publishedOnly) {
    sql += ' AND is_published = 1'
  }
  if (category) {
    sql += ' AND category = ?'
    params.push(category)
  }
  sql += ' ORDER BY COALESCE(event_date, created_at) DESC, created_at DESC'
  if (limit) {
    sql += ' LIMIT ? OFFSET ?'
    params.push(Number(limit), Number(offset))
  }
  const [rows] = await pool.query(sql, params)
  return rows
}

export async function getNewsEventBySlug(slug) {
  const [rows] = await pool.query('SELECT * FROM news_events WHERE slug = ? LIMIT 1', [slug])
  return rows[0] || null
}

export async function getNewsEventById(id) {
  const [rows] = await pool.query('SELECT * FROM news_events WHERE id = ? LIMIT 1', [id])
  return rows[0] || null
}

export async function createNewsEvent(data) {
  const slug = slugify(data.slug || data.title)
  const [result] = await pool.query(
    `INSERT INTO news_events 
     (slug, category, title, excerpt, content, image, author, event_date, is_published, meta_title, meta_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      data.category || 'announcement',
      data.title,
      data.excerpt || '',
      data.content || '',
      data.image || 'calibration-lab',
      data.author || 'W&B Instruments',
      data.event_date || null,
      data.is_published ? 1 : 0,
      data.meta_title || null,
      data.meta_description || null,
    ]
  )
  return { id: result.insertId, slug }
}

export async function updateNewsEvent(id, data) {
  const slug = slugify(data.slug || data.title)
  await pool.query(
    `UPDATE news_events SET
     slug = ?, category = ?, title = ?, excerpt = ?, content = ?, image = ?,
     author = ?, event_date = ?, is_published = ?, meta_title = ?, meta_description = ?
     WHERE id = ?`,
    [
      slug,
      data.category || 'announcement',
      data.title,
      data.excerpt || '',
      data.content || '',
      data.image || 'calibration-lab',
      data.author || 'W&B Instruments',
      data.event_date || null,
      data.is_published ? 1 : 0,
      data.meta_title || null,
      data.meta_description || null,
      id,
    ]
  )
  return { id, slug }
}

export async function deleteNewsEvent(id) {
  const [result] = await pool.query('DELETE FROM news_events WHERE id = ?', [id])
  return result.affectedRows > 0
}

export async function toggleNewsEventPublish(id) {
  const [result] = await pool.query('UPDATE news_events SET is_published = IF(is_published = 1, 0, 1) WHERE id = ?', [id])
  return result.affectedRows > 0
}

/**
 * BLOG POSTS CRUD
 */
export async function getAllBlogPosts({ publishedOnly = true, category = null, limit = null, offset = 0 } = {}) {
  let sql = 'SELECT * FROM blog_posts WHERE 1=1'
  const params = []
  if (publishedOnly) {
    sql += ' AND is_published = 1'
  }
  if (category) {
    sql += ' AND category = ?'
    params.push(category)
  }
  sql += ' ORDER BY created_at DESC'
  if (limit) {
    sql += ' LIMIT ? OFFSET ?'
    params.push(Number(limit), Number(offset))
  }
  const [rows] = await pool.query(sql, params)
  return rows
}

export async function getBlogPostBySlug(slug) {
  const [rows] = await pool.query('SELECT * FROM blog_posts WHERE slug = ? LIMIT 1', [slug])
  return rows[0] || null
}

export async function getBlogPostById(id) {
  const [rows] = await pool.query('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [id])
  return rows[0] || null
}

export async function createBlogPost(data) {
  const slug = slugify(data.slug || data.title)
  const [result] = await pool.query(
    `INSERT INTO blog_posts 
     (slug, category, title, excerpt, content, image, author, reading_time, is_published, meta_title, meta_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      data.category || 'guides',
      data.title,
      data.excerpt || '',
      data.content || '',
      data.image || 'pipes',
      data.author || 'Technical Team',
      data.reading_time || '5 min read',
      data.is_published ? 1 : 0,
      data.meta_title || null,
      data.meta_description || null,
    ]
  )
  return { id: result.insertId, slug }
}

export async function updateBlogPost(id, data) {
  const slug = slugify(data.slug || data.title)
  await pool.query(
    `UPDATE blog_posts SET
     slug = ?, category = ?, title = ?, excerpt = ?, content = ?, image = ?,
     author = ?, reading_time = ?, is_published = ?, meta_title = ?, meta_description = ?
     WHERE id = ?`,
    [
      slug,
      data.category || 'guides',
      data.title,
      data.excerpt || '',
      data.content || '',
      data.image || 'pipes',
      data.author || 'Technical Team',
      data.reading_time || '5 min read',
      data.is_published ? 1 : 0,
      data.meta_title || null,
      data.meta_description || null,
      id,
    ]
  )
  return { id, slug }
}

export async function deleteBlogPost(id) {
  const [result] = await pool.query('DELETE FROM blog_posts WHERE id = ?', [id])
  return result.affectedRows > 0
}

export async function toggleBlogPostPublish(id) {
  const [result] = await pool.query('UPDATE blog_posts SET is_published = IF(is_published = 1, 0, 1) WHERE id = ?', [id])
  return result.affectedRows > 0
}

/**
 * JOB POSTINGS CRUD
 */
export async function getAllJobPostings({ activeOnly = true, department = null, limit = null, offset = 0 } = {}) {
  let sql = 'SELECT * FROM job_postings WHERE 1=1'
  const params = []
  if (activeOnly) {
    sql += ' AND is_active = 1'
  }
  if (department) {
    sql += ' AND department = ?'
    params.push(department)
  }
  sql += ' ORDER BY created_at DESC'
  if (limit) {
    sql += ' LIMIT ? OFFSET ?'
    params.push(Number(limit), Number(offset))
  }
  const [rows] = await pool.query(sql, params)
  return rows
}

export async function getJobPostingById(id) {
  const [rows] = await pool.query('SELECT * FROM job_postings WHERE id = ? LIMIT 1', [id])
  return rows[0] || null
}

export async function createJobPosting(data) {
  const slug = slugify(data.slug || data.title)
  const [result] = await pool.query(
    `INSERT INTO job_postings 
     (slug, title, department, location, type, experience, description, requirements, benefits, is_active, closing_date, meta_title, meta_description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      data.title,
      data.department || 'calibration',
      data.location || 'Kilsyth, Melbourne VIC',
      data.type || 'Full-time',
      data.experience || '3+ years experience',
      data.description || '',
      data.requirements || '',
      data.benefits || '',
      data.is_active ? 1 : 0,
      data.closing_date || null,
      data.meta_title || null,
      data.meta_description || null,
    ]
  )
  return { id: result.insertId, slug }
}

export async function updateJobPosting(id, data) {
  const slug = slugify(data.slug || data.title)
  await pool.query(
    `UPDATE job_postings SET
     slug = ?, title = ?, department = ?, location = ?, type = ?, experience = ?,
     description = ?, requirements = ?, benefits = ?, is_active = ?, closing_date = ?,
     meta_title = ?, meta_description = ?
     WHERE id = ?`,
    [
      slug,
      data.title,
      data.department || 'calibration',
      data.location || 'Kilsyth, Melbourne VIC',
      data.type || 'Full-time',
      data.experience || '3+ years experience',
      data.description || '',
      data.requirements || '',
      data.benefits || '',
      data.is_active ? 1 : 0,
      data.closing_date || null,
      data.meta_title || null,
      data.meta_description || null,
      id,
    ]
  )
  return { id, slug }
}

export async function deleteJobPosting(id) {
  const [result] = await pool.query('DELETE FROM job_postings WHERE id = ?', [id])
  return result.affectedRows > 0
}

export async function toggleJobPostingActive(id) {
  const [result] = await pool.query('UPDATE job_postings SET is_active = IF(is_active = 1, 0, 1) WHERE id = ?', [id])
  return result.affectedRows > 0
}

/**
 * JOB APPLICATIONS (LEADS) CRUD
 */
export async function createJobApplication(data) {
  const [result] = await pool.query(
    `INSERT INTO job_applications
     (ref, role, area, name, email, phone, message, resume_filename, resume_original_name, resume_size, resume_mime, status, ip)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.ref,
      data.role || 'General Application',
      data.area || 'calibration',
      data.name,
      data.email,
      data.phone || null,
      data.message || '',
      data.resume_filename || null,
      data.resume_original_name || null,
      data.resume_size || null,
      data.resume_mime || null,
      data.status || 'new',
      data.ip || null,
    ]
  )
  return { id: result.insertId, ref: data.ref }
}

export async function getAllJobApplications({ status = null, limit = null, offset = 0 } = {}) {
  let sql = 'SELECT * FROM job_applications WHERE 1=1'
  const params = []
  if (status && status !== 'all') {
    sql += ' AND status = ?'
    params.push(status)
  }
  sql += ' ORDER BY created_at DESC'
  if (limit) {
    sql += ' LIMIT ? OFFSET ?'
    params.push(Number(limit), Number(offset))
  }
  const [rows] = await pool.query(sql, params)
  return rows
}

export async function getJobApplicationById(id) {
  const [rows] = await pool.query('SELECT * FROM job_applications WHERE id = ? LIMIT 1', [id])
  return rows[0] || null
}

export async function updateJobApplicationStatus(id, status) {
  const valid = ['new', 'reviewing', 'shortlisted', 'rejected']
  if (!valid.includes(status)) return false
  const [result] = await pool.query('UPDATE job_applications SET status = ? WHERE id = ?', [status, id])
  return result.affectedRows > 0
}

export async function deleteJobApplication(id) {
  const [result] = await pool.query('DELETE FROM job_applications WHERE id = ?', [id])
  return result.affectedRows > 0
}

export async function getJobApplicationsStats() {
  const [rows] = await pool.query(`
    SELECT 
      COUNT(*) AS total,
      COALESCE(SUM(IF(status = 'new', 1, 0)), 0) AS new_count,
      COALESCE(SUM(IF(status = 'reviewing', 1, 0)), 0) AS reviewing_count,
      COALESCE(SUM(IF(status = 'shortlisted', 1, 0)), 0) AS shortlisted_count,
      COALESCE(SUM(IF(status = 'rejected', 1, 0)), 0) AS rejected_count
    FROM job_applications
  `)
  return rows[0] || { total: 0, new_count: 0, reviewing_count: 0, shortlisted_count: 0, rejected_count: 0 }
}
