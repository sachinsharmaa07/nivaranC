import multer from 'multer'

const storage = multer.memoryStorage()

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /^image\/(jpeg|jpg|png|webp)$/i
    const isAllowed = allowedTypes.test(file.mimetype || '')

    if (isAllowed) {
      return cb(null, true)
    }
    const err = new Error('Only JPEG, JPG, PNG, and WebP images are allowed')
    err.statusCode = 400
    return cb(err)
  },
})

export default upload
