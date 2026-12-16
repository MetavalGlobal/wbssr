import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import { ROOT_DIR } from '../config/env.js'

export const RESUMES_DIR = path.join(ROOT_DIR, 'uploads', 'resumes')

// Ensure uploads/resumes directory exists on server startup
if (!fs.existsSync(RESUMES_DIR)) {
  fs.mkdirSync(RESUMES_DIR, { recursive: true })
}

/**
 * Disk storage configuration for server-side local storage only (No AWS S3 / external services)
 */
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(RESUMES_DIR)) {
      fs.mkdirSync(RESUMES_DIR, { recursive: true })
    }
    cb(null, RESUMES_DIR)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.pdf'
    const safeBase = file.originalname
      .replace(ext, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 32)
    const timestamp = Date.now()
    const rand = Math.random().toString(36).slice(2, 8)
    cb(null, `${safeBase}-${timestamp}-${rand}${ext}`)
  },
})

/**
 * Document file filter - allows strictly PDF, DOC, and DOCX documents
 */
const documentFileFilter = (req, file, cb) => {
  const allowedExtensions = ['.pdf', '.doc', '.docx']
  const ext = path.extname(file.originalname).toLowerCase()
  const allowedMimetypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/octet-stream',
  ]

  if (allowedExtensions.includes(ext) || allowedMimetypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    const err = new Error('Only document files (.pdf, .doc, .docx) are allowed.')
    err.code = 'INVALID_FILE_TYPE'
    cb(err, false)
  }
}

/**
 * Multer middleware: 5MB maximum file size limit, single document upload
 */
export const uploadResume = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // Exactly 5MB limit
    files: 1,
    fields: 20,
    fieldSize: 64 * 1024,
  },
  fileFilter: documentFileFilter,
}).single('cv')
