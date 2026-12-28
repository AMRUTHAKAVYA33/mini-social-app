const path = require('node:path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true })
const express = require('express')
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const multer = require('multer')
const { MONGODB_URI, JWT_SECRET, PORT = 5000, CLIENT_URL } = process.env
const app = express()
if (CLIENT_URL) app.use(require('cors')({origin: new URL(CLIENT_URL).origin}))
app.get('/health', (req, res) => res.sendStatus(mongoose.connection.readyState === 1 ? 200 : 503))
const User = mongoose.model('User', new mongoose.Schema({
  name: String, email: { type: String, unique: true }, passwordHash: String
}))
const Post = mongoose.model('Post', new mongoose.Schema({
  author: {type: mongoose.Schema.Types.ObjectId, ref: 'User'},
  text: String, image: String, likes: [String], comments: [{name: String, text: String}]
}, {timestamps: true}))
const clean = value => typeof value === 'string' ? value.trim() : ''
const profile = u => ({id: u.id, name: u.name, email: u.email})
const fail = (res, message, status = 400) => res.status(status).json({message})
const upload = multer({limits: {fileSize: 4 * 1024 * 1024, files: 1, fields: 1}})
app.use(express.json())
app.use(express.static(path.resolve(__dirname, '../../client/dist')))

app.post(['/api/auth/signup','/api/auth/login'], async (req, res) => {
  const {name, email, password} = req.body || {}
  const address = clean(email).toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(address) || address.length > 254 ||
      typeof password !== 'string' || !password || Buffer.byteLength(password) > 72)
    return fail(res, 'Enter a valid email and password (up to 72 bytes).')
  let user
  if (req.path.endsWith('/signup')) {
    if (!clean(name) || name.length > 100) return fail(res, 'Enter a name up to 100 characters.')
    user = await User.create({name: clean(name), email: address, passwordHash: await bcrypt.hash(password, 12)})
  } else {
    user = await User.findOne({email: address})
    if (!user || !await bcrypt.compare(password, user.passwordHash))
      return fail(res, 'Incorrect email or password.', 401)
  }
  res.json({user: profile(user), token: jwt.sign({sub: user.id}, JWT_SECRET, {expiresIn: '7d'})})
})

app.use('/api', async (req, res, next) => {
  let id
  try {
    id = jwt.verify((req.get('authorization') || '').replace(/^Bearer /, ''), JWT_SECRET, {algorithms:['HS256']}).sub
  } catch {
    return fail(res, 'Please log in.', 401)
  }
  req.user = await User.findById(id).select('name email')
  if (!req.user) return fail(res, 'Please log in.', 401)
  next()
})
app.get('/api/auth/me', (req, res) => res.json({user: profile(req.user)}))
app.get('/api/posts', async (req, res) => {
  const posts = await Post.find().sort({createdAt: -1}).populate('author', 'name')
  res.json({posts})
})
app.post('/api/posts', upload.single('image'), async (req, res) => {
  const text = clean(req.body?.text)
  let image = ''
  if (req.file) {
    const {mimetype, buffer} = req.file
    if (!/^image\/(png|jpeg|gif|webp)$/.test(mimetype)) return fail(res, 'Choose PNG, JPEG, GIF or WebP.')
    image = 'data:' + mimetype + ';base64,' + buffer.toString('base64')
  }
  if ((!text && !image) || text.length > 10000) return fail(res, 'Add a photo or up to 10,000 characters.')
  const post = await Post.create({author: req.user.id, text, image})
  res.status(201).json(await post.populate('author', 'name'))
})
app.post(['/api/posts/:id/like','/api/posts/:id/comments'], async (req, res) => {
  const id = req.user.id
  let update
  if (req.path.endsWith('/like')) {
    update = [{$set: {likes: {$cond: [
      {$in: [id, '$likes']}, {$setDifference: ['$likes', [id]]}, {$concatArrays: ['$likes', [id]]}
    ]}}}]
  } else {
    const text = clean(req.body?.text)
    if (!text || text.length > 2000) return fail(res, 'Enter up to 2,000 characters.')
    update = {$push: {comments: {name: req.user.name, text}}}
  }
  const post = await Post.findByIdAndUpdate(req.params.id, update, {new:true}).populate('author','name')
  if (!post) return fail(res, 'Post unavailable.', 404)
  res.json(post)
})
app.use((err, req, res, next) => {
  if (err.code === 11000) return fail(res, 'Email already registered.', 409)
  if (err instanceof multer.MulterError) return fail(res, 'Upload one image up to 4 MB.')
  if (err.name === 'CastError' || err.status === 400) return fail(res, 'Invalid request.')
  console.error(err.name, err.code)
  fail(res, 'Unable to complete request.', 500)
})

async function start() {
  if (!MONGODB_URI || !JWT_SECRET) throw Error('Missing configuration')
  await mongoose.connect(MONGODB_URI, {serverSelectionTimeoutMS: 5000})
  await User.init()
  const hosted = process.env.RENDER || process.env.NODE_ENV === 'production'
  app.listen(Number(PORT || 5000), hosted ? '0.0.0.0' : '127.0.0.1', () => console.log('MongoDB connected. API on port', PORT || 5000))
  const clientPort = !hosted && CLIENT_URL && Number(new URL(CLIENT_URL).port)
  if (clientPort && clientPort !== Number(PORT)) {
    app.listen(clientPort, 'localhost', err => {
      if (err) console.error('Client port unavailable', err.code)
      else console.log('Mini Social running at', CLIENT_URL)
    })
  }
}
start().catch(err => {
  console.error('Startup failed', err.name, err.code)
  process.exit(1)
})
