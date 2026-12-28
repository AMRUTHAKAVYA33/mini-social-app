import {useState, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'

const origin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '')

async function api(path, body) {
  const token = localStorage.getItem('token')
  const headers = token ? {Authorization: 'Bearer ' + token} : {}
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  const res = await fetch(origin + '/api' + path, {
    headers, method: body ? 'POST' : 'GET', body
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const error = new Error(data?.message || 'Could not reach Mini Social.')
    error.status = res.status
    throw error
  }
  return data
}

function Auth({onLogin}) {
  const [signup, setSignup] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget))
      const result = await api(signup ? '/auth/signup' : '/auth/login', fields)
      localStorage.setItem('token', result.token)
      onLogin(result.user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return <main className="auth-page">
    <section className="brand-panel">
      <div className="brand-mark">M</div>
      <h1>Mini Social</h1>
      <p>Share moments, ideas, and conversations.</p>
    </section>
    <form className="auth-card" onSubmit={submit}>
      <h2>{signup ? 'Create account' : 'Welcome back'}</h2>
      {signup && <label>Name<input name="name" required maxLength={100}/></label>}
      <label>Email<input type="email" name="email" required/></label>
      <label>Password<input type="password" name="password" required/></label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="primary" disabled={busy}>{signup ? 'Sign up' : 'Log in'}</button>
      <button className="text-button" type="button" disabled={busy}
        onClick={() => { setSignup(!signup); setError('') }}>
        {signup ? 'Already have an account? Log in' : 'New here? Create account'}
      </button>
    </form>
  </main>
}

function Composer({user, onPost}) {
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData()
    data.append('text', text)
    if (image) data.append('image', image)
    setBusy(true)
    try {
      onPost(await api('/posts', data))
      form.reset()
      setText('')
      setImage(null)
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }
  return <form className="composer" onSubmit={submit}>
    <div className="avatar">{user.name[0].toUpperCase()}</div>
    <div className="composer-body">
      <textarea placeholder="What's happening?" value={text} disabled={busy}
        maxLength={10000} onChange={e => setText(e.target.value)}/>
      {image && <div className="file-name">{image.name}</div>}
      <div className="composer-actions">
        <label className="upload">Photo<input type="file" disabled={busy}
          accept="image/jpeg,image/png,image/gif,image/webp" onChange={e => setImage(e.target.files[0])}/></label>
        <button className="primary" disabled={busy || (!text.trim() && !image)}>Post</button>
      </div>
    </div>
  </form>
}

function Post({post, user, onUpdate}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const liked = post.likes.includes(user.id)
  async function update(action) {
    const comment = action === 'comments'
    if (busy || (comment && !text.trim())) return
    setBusy(true)
    try {
      onUpdate(await api('/posts/' + post._id + '/' + action, comment ? {text} : {}))
      if (comment) setText('')
    } catch (err) {
      alert(err.message)
    } finally {
      setBusy(false)
    }
  }
  const name = post.author?.name || 'Unknown'
  return <article className="post">
    <div className="post-head">
      <div className="avatar">{name[0]}</div>
      <div><b>{name}</b><small>{new Date(post.createdAt).toLocaleString()}</small></div>
    </div>
    {post.text && <p>{post.text}</p>}
    {post.image && <img className="post-image" src={post.image} loading="lazy" alt="Post attachment"/>}
    <div className="post-actions">
      <button className={liked ? 'liked' : ''} aria-pressed={liked} disabled={busy}
        onClick={() => update('like')}>♥ {post.likes.length}</button>
      <span>{post.comments.length} {post.comments.length === 1 ? 'comment' : 'comments'}</span>
    </div>
    {post.comments.map(c => <div className="comment" key={c._id}><b>{c.name}</b><span>{c.text}</span></div>)}
    <form className="comment-form" onSubmit={e => { e.preventDefault(); update('comments') }}>
      <input value={text} disabled={busy} maxLength={2000} onChange={e => setText(e.target.value)} placeholder="Write a comment…"/>
      <button disabled={busy || !text.trim()}>Send</button>
    </form>
  </article>
}

function Feed({user, logout}) {
  const [posts, setPosts] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api('/posts').then(data => setPosts(data.posts)).catch(err => setError(err.message))
  }, [])
  function replace(post) {
    setPosts(items => items.map(item => item._id === post._id ? post : item))
  }
  return <>
    <header><div className="header-inner">
      <div className="logo"><span>M</span> Mini Social</div>
      <div className="profile"><b>{user.name}</b><button onClick={logout}>Logout</button></div>
    </div></header>
    <main className="feed">
      {error && <div role="alert">{error}</div>}
      {posts && <Composer user={user} onPost={post => setPosts(items => [post, ...items])}/>}
      {posts?.map(post => <Post key={post._id} post={post} user={user} onUpdate={replace}/>)}
      {posts?.length === 0 && <div className="empty">No posts yet. Start the conversation!</div>}
    </main>
  </>
}

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  function logout() {
    localStorage.removeItem('token')
    setUser(null)
  }
  useEffect(() => {
    if (!localStorage.getItem('token')) return setLoading(false)
    api('/auth/me').then(data => setUser(data.user)).catch(err => {
      if (err.status === 401) logout()
    }).finally(() => setLoading(false))
  }, [])
  if (loading) return <div className="loading">Loading…</div>
  return user ? <Feed user={user} logout={logout}/> : <Auth onLogin={setUser}/>
}

createRoot(document.getElementById('root')).render(<App/>)
