import { useState, useEffect } from 'react'
import App from './App.jsx'

const ACCOUNTS_KEY = 'studentai_accounts_v1'
const SESSION_KEY = 'studentai_active_session_v1'
const WORKSPACE_PREFIX = 'studentai_workspace_v1_'

const USER_DATA_KEYS = [
  'studentai_tasks_v1',
  'studentai_theme_v1',
  'studentai_study_seconds_v1',
  'studentai_calc_history_v1',
  'studentai_weekly_timetable_v1',
  'studentai_ai_chat_v1',
  'studentai_reminders_v1',
  'studentai_maths_quiz_best_v1',
]

async function callCloudAccount(payload) {
  try {
    const res = await fetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 404 || res.status === 503) return { unavailable: true, status: res.status }
    const data = await res.json().catch(() => ({}))
    return { ...data, status: res.status, ok: res.ok }
  } catch {
    return { unavailable: true }
  }
}

function encodeSyncCode(obj) {
  const json = JSON.stringify(obj)
  const bytes = new TextEncoder().encode(json)
  let bin = ''
  bytes.forEach(b => { bin += String.fromCharCode(b) })
  return `SAI1:${btoa(bin)}`
}

function decodeSyncCode(raw) {
  const trimmed = (raw || '').trim()
  if (trimmed.startsWith('SAI1:')) {
    const bin = atob(trimmed.slice(5))
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  }
  return JSON.parse(trimmed)
}

function readAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAccounts(accounts) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts))
  } catch (error) {
    console.error('Could not save accounts:', error)
  }
}

function readSessionId() {
  try {
    return localStorage.getItem(SESSION_KEY) || ''
  } catch {
    return ''
  }
}

function writeSessionId(userId) {
  try {
    if (userId) localStorage.setItem(SESSION_KEY, userId)
    else localStorage.removeItem(SESSION_KEY)
  } catch (error) {
    console.error('Could not save session:', error)
  }
}

function snapshotCurrentWorkspace() {
  const data = {}
  for (const key of USER_DATA_KEYS) {
    try {
      const value = localStorage.getItem(key)
      if (value !== null) data[key] = value
    } catch { /* ignore */ }
  }
  return data
}

function clearCurrentWorkspace() {
  for (const key of USER_DATA_KEYS) {
    try {
      localStorage.removeItem(key)
    } catch { /* ignore */ }
  }
}

function saveUserWorkspace(userId) {
  if (!userId) return
  try {
    localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(snapshotCurrentWorkspace()))
  } catch (error) {
    console.error('Could not save user workspace:', error)
  }
}

function loadUserWorkspace(userId) {
  clearCurrentWorkspace()
  if (!userId) return
  try {
    const raw = localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return
    for (const key of USER_DATA_KEYS) {
      if (typeof parsed[key] === 'string') {
        localStorage.setItem(key, parsed[key])
      }
    }
  } catch (error) {
    console.error('Could not load user workspace:', error)
  }
}

function createSalt() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(12)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`
}

async function hashPassword(password, salt) {
  const input = `${salt}:${password}`
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(input)
      const digest = await crypto.subtle.digest('SHA-256', encoded)
      return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    } catch { /* fall through to fallback */ }
  }
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 0x01000193)
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

function formatInitial(name) {
  return (name || 'S').trim().charAt(0).toUpperCase() || 'S'
}

export default function AuthGate() {
  const [accounts, setAccounts] = useState(readAccounts)
  const [activeUserId, setActiveUserId] = useState(() => {
    const savedAccounts = readAccounts()
    const savedId = readSessionId()
    if (savedId && savedAccounts.some(acc => acc.id === savedId)) {
      return savedId
    }
    return ''
  })

  const activeUser = accounts.find(acc => acc.id === activeUserId) || null

  const [mode, setMode] = useState(() => (readAccounts().length > 0 ? 'login' : 'signup'))
  const [fullName, setFullName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [studyGoal, setStudyGoal] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [syncCodeInput, setSyncCodeInput] = useState('')

  useEffect(() => {
    if (activeUser) return
    try {
      const savedTheme = localStorage.getItem('studentai_theme_v1') || 'aurora'
      document.documentElement.setAttribute('data-theme', savedTheme)
    } catch {
      document.documentElement.setAttribute('data-theme', 'aurora')
    }
  }, [activeUser])

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  async function handleSignup(event) {
    event.preventDefault()
    if (busy) return
    const trimmedName = fullName.trim()
    const normalizedId = identifier.trim().toLowerCase()
    const trimmedGoal = studyGoal.trim()

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).')
      return
    }
    if (normalizedId.length < 3 || /\s/.test(normalizedId)) {
      setError('Enter a valid email or username (at least 3 characters, no spaces).')
      return
    }
    if (accounts.some(acc => acc.identifier === normalizedId)) {
      setError('An account with this email or username already exists. Try logging in.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const salt = createSalt()
      const passwordHash = await hashPassword(password, salt)
      const newUser = {
        id: `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        name: trimmedName,
        identifier: normalizedId,
        goal: trimmedGoal,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      }

      // Preserve any existing pre-login workspace data for the first account created on this device.
      const isFirstAccount = accounts.length === 0
      if (!isFirstAccount) {
        clearCurrentWorkspace()
      }
      saveUserWorkspace(newUser.id)

      const updatedAccounts = [newUser, ...accounts]
      writeAccounts(updatedAccounts)
      writeSessionId(newUser.id)
      setAccounts(updatedAccounts)
      setActiveUserId(newUser.id)

      // Best-effort cloud sync if Vercel KV is configured
      callCloudAccount({
        action: 'signup',
        account: newUser,
        workspace: snapshotCurrentWorkspace(),
      })

      setFullName('')
      setIdentifier('')
      setStudyGoal('')
      setPassword('')
      setConfirmPassword('')
    } catch {
      setError('Could not create your account. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    if (busy) return
    const normalizedId = identifier.trim().toLowerCase()
    if (!normalizedId || !password) {
      setError('Please enter your email/username and password.')
      return
    }

    setBusy(true)
    setError('')
    try {
      let targetUser = accounts.find(acc => acc.identifier === normalizedId) || null
      let cloudWorkspace = null

      if (!targetUser) {
        const cloudRes = await callCloudAccount({ action: 'login', identifier: normalizedId })
        if (cloudRes.ok && cloudRes.account) {
          targetUser = cloudRes.account
          cloudWorkspace = cloudRes.workspace || {}
        } else if (cloudRes.status === 404 && !cloudRes.unavailable) {
          setError('No account found with that email or username.')
          return
        } else {
          setError('Is device par yeh account save nahi hai. Doosre device par login karne ke liye niche "Restore from Sync Code" use karein.')
          return
        }
      }

      const checkHash = await hashPassword(password, targetUser.salt)
      if (checkHash !== targetUser.passwordHash) {
        setError('Incorrect password. Please try again.')
        return
      }

      if (cloudWorkspace) {
        localStorage.setItem(`${WORKSPACE_PREFIX}${targetUser.id}`, JSON.stringify(cloudWorkspace))
        const merged = [targetUser, ...accounts.filter(a => a.id !== targetUser.id)]
        writeAccounts(merged)
        setAccounts(merged)
      }

      loadUserWorkspace(targetUser.id)
      writeSessionId(targetUser.id)
      setActiveUserId(targetUser.id)
      setPassword('')
      setConfirmPassword('')
    } catch {
      setError('Could not sign in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function handleLogout() {
    if (activeUser) {
      saveUserWorkspace(activeUser.id)
      callCloudAccount({
        action: 'sync',
        userId: activeUser.id,
        account: activeUser,
        workspace: snapshotCurrentWorkspace(),
      })
    }
    clearCurrentWorkspace()
    writeSessionId('')
    setActiveUserId('')
    setMode('login')
    setError('')
    setPassword('')
    if (window.history.replaceState) {
      window.history.replaceState({ page: 'Dashboard' }, '')
    }
  }

  function handleExportSyncCode() {
    if (!activeUser) return ''
    saveUserWorkspace(activeUser.id)
    const workspace = snapshotCurrentWorkspace()
    callCloudAccount({
      action: 'sync',
      userId: activeUser.id,
      account: activeUser,
      workspace,
    })
    return encodeSyncCode({ v: 1, account: activeUser, workspace })
  }

  function applyRestoredPayload(payload) {
    if (!payload || !payload.account || !payload.account.id) {
      throw new Error('Invalid sync code or backup file.')
    }
    const { account, workspace = {} } = payload
    localStorage.setItem(`${WORKSPACE_PREFIX}${account.id}`, JSON.stringify(workspace))
    const merged = [account, ...accounts.filter(a => a.id !== account.id && a.identifier !== account.identifier)]
    writeAccounts(merged)
    setAccounts(merged)
    loadUserWorkspace(account.id)
    writeSessionId(account.id)
    setActiveUserId(account.id)
    setSyncCodeInput('')
    setRestoreOpen(false)
    setError('')
  }

  function handleRestoreSyncCode(e) {
    e.preventDefault()
    try {
      const payload = decodeSyncCode(syncCodeInput)
      applyRestoredPayload(payload)
    } catch {
      setError('Invalid Sync Code. Please paste the full code copied from your other device.')
    }
  }

  function handleRestoreFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const payload = decodeSyncCode(String(reader.result || ''))
        applyRestoredPayload(payload)
      } catch {
        setError('Invalid backup file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function handleUpdateProfile({ name, goal }) {
    if (!activeUser) return
    const trimmedName = (name || '').trim()
    if (!trimmedName) return
    const updatedAccounts = accounts.map(acc =>
      acc.id === activeUser.id
        ? { ...acc, name: trimmedName, goal: (goal || '').trim() }
        : acc
    )
    writeAccounts(updatedAccounts)
    setAccounts(updatedAccounts)
  }

  if (activeUser) {
    return (
      <App
        key={activeUser.id}
        currentUser={activeUser}
        onLogout={handleLogout}
        onUpdateProfile={handleUpdateProfile}
        onExportSyncCode={handleExportSyncCode}
      />
    )
  }

  return (
    <div className="app auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="logo-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
              <path d="M22 10v6" />
              <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
            </svg>
          </span>
          <div>
            <strong>StudentAI</strong>
            <small>Personal study planner &amp; focus workspace</small>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
          >
            Log In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'active' : ''}
            onClick={() => switchMode('signup')}
          >
            Create Account
          </button>
        </div>

        <div className="auth-heading">
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p>
            {mode === 'login'
              ? 'Sign in to open your tasks, timetable, and study progress.'
              : 'Set up your personal StudentAI space in seconds.'}
          </p>
        </div>

        {mode === 'login' && accounts.length > 0 && (
          <div className="auth-saved">
            <span>Saved on this device</span>
            <div className="auth-saved-list">
              {accounts.slice(0, 4).map(acc => (
                <button
                  type="button"
                  key={acc.id}
                  className={`auth-saved-chip${identifier.trim().toLowerCase() === acc.identifier ? ' active' : ''}`}
                  onClick={() => {
                    setIdentifier(acc.identifier)
                    setError('')
                  }}
                >
                  <i>{formatInitial(acc.name)}</i>
                  <span>{acc.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={mode === 'login' ? handleLogin : handleSignup}>
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Full Name</span>
              <input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                required
              />
            </label>
          )}

          <label className="auth-field">
            <span>Email or Username</span>
            <input
              type="text"
              autoComplete="username"
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              placeholder="e.g. aarav@example.com or aarav"
              required
            />
          </label>

          {mode === 'signup' && (
            <label className="auth-field">
              <span>Class / Exam Goal <small>(optional)</small></span>
              <input
                type="text"
                value={studyGoal}
                onChange={e => setStudyGoal(e.target.value)}
                placeholder="e.g. Class 12 · JEE, NEET, B.Tech"
              />
            </label>
          )}

          <label className="auth-field">
            <span>Password</span>
            <div className="auth-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                required
              />
              <button
                type="button"
                className="auth-eye-btn"
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {mode === 'signup' && (
            <label className="auth-field">
              <span>Confirm Password</span>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                required
              />
            </label>
          )}

          <button type="submit" className="auth-submit-btn" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account & Enter'}
          </button>
        </form>

        <p className="auth-footer-note">
          {mode === 'login' ? (
            <>
              New here?{' '}
              <button type="button" onClick={() => switchMode('signup')}>Create an account</button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button type="button" onClick={() => switchMode('login')}>Log in instead</button>
            </>
          )}
        </p>

        <div className="auth-sync-box">
          <button
            type="button"
            className="auth-sync-toggle"
            onClick={() => { setRestoreOpen(v => !v); setError('') }}
          >
            {restoreOpen ? 'Hide Device Transfer' : '📱 Doosre device se account layein (Sync Code / Backup)'}
          </button>

          {restoreOpen && (
            <form className="auth-sync-form" onSubmit={handleRestoreSyncCode}>
              <textarea
                rows={3}
                value={syncCodeInput}
                onChange={e => setSyncCodeInput(e.target.value)}
                placeholder="Paste Sync Code (SAI1:...) from your other device..."
              />
              <div className="auth-sync-actions">
                <button type="submit" className="auth-submit-btn" disabled={!syncCodeInput.trim()}>
                  Restore &amp; Log In
                </button>
                <label className="auth-file-btn">
                  Upload Backup File
                  <input type="file" accept=".studentai,.txt,.json" hidden onChange={handleRestoreFile} />
                </label>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
