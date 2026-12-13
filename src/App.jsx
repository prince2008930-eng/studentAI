import { useState, useEffect, useRef } from 'react'
import './App.css'
import MathsQuizPage from './MathsQuizPage'
import RemindersPage from './RemindersPage'
import AIAssistantPage from './AIAssistantPage'

const STORAGE_KEY = 'studentai_tasks_v1'

const THEMES = [
  { id: 'aurora', name: 'Aurora', swatch: 'linear-gradient(135deg, #8b5cf6, #06b6d4)' },
  { id: 'sunset', name: 'Sunset', swatch: 'linear-gradient(135deg, #f43f5e, #f59e0b)' },
  { id: 'emerald', name: 'Emerald', swatch: 'linear-gradient(135deg, #10b981, #06b6d4)' },
  { id: 'gold', name: 'Obsidian Gold', swatch: 'linear-gradient(135deg, #18181b 45%, #fbbf24 45%)' },
  { id: 'daylight', name: 'Daylight', swatch: 'linear-gradient(135deg, #ffffff 45%, #7c6bff 45%)' },
]

const NAV_ICON_PATHS = {
  dashboard: (
    <>
      <rect width="7" height="9" x="3" y="3" rx="1.5" />
      <rect width="7" height="5" x="14" y="3" rx="1.5" />
      <rect width="7" height="9" x="14" y="12" rx="1.5" />
      <rect width="7" height="5" x="3" y="16" rx="1.5" />
    </>
  ),
  tasks: (
    <>
      <rect width="8" height="4" x="8" y="2" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </>
  ),
  ai: (
    <>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </>
  ),
  study: (
    <>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </>
  ),
  progress: (
    <>
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="M18 17V9M13 17V5M8 17v-3" />
    </>
  ),
  calculator: (
    <>
      <rect width="16" height="20" x="4" y="2" rx="2" />
      <path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
    </>
  ),
  palette: (
    <>
      <circle cx="13.5" cy="6.5" r=".5" />
      <circle cx="17.5" cy="10.5" r=".5" />
      <circle cx="8.5" cy="7.5" r=".5" />
      <circle cx="6.5" cy="12.5" r=".5" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </>
  ),
}

function NavIcon({ name }) {
  return (
    <svg className="nav-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {NAV_ICON_PATHS[name]}
    </svg>
  )
}

function LogoMark({ className = '' }) {
  return (
    <span className={`logo-mark ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
        <path d="M22 10v6" />
        <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
      </svg>
    </span>
  )
}

function ClockTimePicker({ label, value, onChange }) {
  const [rawH, rawM] = (value || '09:00').split(':').map(Number)
  const period = rawH >= 12 ? 'PM' : 'AM'
  const hour12 = rawH % 12 || 12
  const minute = Number.isFinite(rawM) ? rawM : 0

  function update(nextHour12, nextMin, nextPeriod) {
    let h24 = nextHour12 % 12
    if (nextPeriod === 'PM') h24 += 12
    onChange(`${String(h24).padStart(2, '0')}:${String(nextMin).padStart(2, '0')}`)
  }

  return (
    <div className="tt-clock-picker">
      <span className="tt-clock-label">{label}</span>
      <div className="tt-clock-controls">
        <select
          aria-label={`${label} hour`}
          value={hour12}
          onChange={e => update(Number(e.target.value), minute, period)}
        >
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(h => (
            <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
          ))}
        </select>
        <span className="tt-clock-colon">:</span>
        <select
          aria-label={`${label} minute`}
          value={minute}
          onChange={e => update(hour12, Number(e.target.value), period)}
        >
          {Array.from({ length: 12 }, (_, idx) => idx * 5).map(m => (
            <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
          ))}
        </select>
        <div className="tt-ampm" role="group" aria-label={`${label} AM or PM`}>
          <button
            type="button"
            className={period === 'AM' ? 'active' : ''}
            onClick={() => update(hour12, minute, 'AM')}
          >
            AM
          </button>
          <button
            type="button"
            className={period === 'PM' ? 'active' : ''}
            onClick={() => update(hour12, minute, 'PM')}
          >
            PM
          </button>
        </div>
      </div>
    </div>
  )
}

function DashboardTaskItem({ task, onComplete }) {
  const [dragX, setDragX] = useState(0)
  const [threshold, setThreshold] = useState(80)
  const [isDragging, setIsDragging] = useState(false)
  const dragRef = useRef(null)

  const readyToComplete = dragX >= threshold

  function handlePointerDown(event) {
    if (task.done) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const width = event.currentTarget.offsetWidth
    const nextThreshold = Math.min(105, Math.max(68, Math.round(width * 0.25)))
    setThreshold(nextThreshold)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      width,
      threshold: nextThreshold,
      lastDx: 0,
      active: false,
    }
  }

  function handlePointerMove(event) {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY

    if (!state.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null
        return
      }
      if (dx > 6 && dx > Math.abs(dy)) {
        state.active = true
        setIsDragging(true)
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* ignore */ }
      } else {
        return
      }
    }

    const maxSlide = Math.max(130, state.width * 0.55)
    const clampedDx = Math.max(0, Math.min(maxSlide, dx))
    state.lastDx = clampedDx
    setDragX(clampedDx)
  }

  function finishDrag(event) {
    const state = dragRef.current
    if (!state || state.pointerId !== event.pointerId) return
    const completed = state.active && state.lastDx >= state.threshold
    dragRef.current = null
    setIsDragging(false)
    setDragX(0)
    if (completed) onComplete(task.id)
  }

  return (
    <li className={`dash-task${task.done ? ' done' : ''}${isDragging ? ' dragging' : ''}${readyToComplete ? ' ready' : ''}`}>
      {!task.done && dragX > 0 && (
        <div
          className={`dash-task-reveal${readyToComplete ? ' ready' : ''}`}
          aria-hidden="true"
          style={{ width: `${dragX}px` }}
        >
          <span>{readyToComplete ? '✓ Done' : '→'}</span>
        </div>
      )}
      <div
        className="dash-task-front"
        style={dragX ? { transform: `translateX(${dragX}px)` } : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        tabIndex={task.done ? undefined : 0}
        role={task.done ? undefined : 'button'}
        aria-label={task.done ? undefined : `Slide right to complete ${task.title}`}
        onKeyDown={task.done ? undefined : event => {
          if (event.key === 'ArrowRight') {
            event.preventDefault()
            onComplete(task.id)
          }
        }}
      >
        <div className="dash-task-left">
          <span className={task.done ? 'dash-task-check' : 'dash-task-circle'} aria-hidden="true">
            {task.done ? '✓' : ''}
          </span>
          <span className="dash-task-title">{task.title}</span>
        </div>
        <div className="dash-task-right">
          {task.done ? (
            <span className="dash-task-done-pill">Completed</span>
          ) : (
            <span className="dash-task-slide-hint">Slide →</span>
          )}
          <span className="dash-task-subject">{task.subject || 'General'}</span>
        </div>
      </div>
    </li>
  )
}

const navigation = [
  { name: 'Dashboard', icon: <NavIcon name="dashboard" />, short: 'Home' },
  { name: 'Daily Tasks', icon: <NavIcon name="tasks" />, short: 'Tasks' },
  { name: 'AI Assistant', icon: <NavIcon name="ai" />, short: 'AI' },
  { name: 'Study Plan', icon: <NavIcon name="study" />, short: 'Plan' },
  { name: 'Progress', icon: <NavIcon name="progress" />, short: 'Progress' },
]

function getTodayString() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function loadTasks(storageKey, fallback = []) {
  try {
    const saved = localStorage.getItem(storageKey)

    if (saved !== null) {
      const parsed = JSON.parse(saved)
      if (Array.isArray(parsed)) return parsed
    }
  } catch (error) {
    console.error('Could not load tasks:', error)
  }

  return fallback
}

function getInitialTasks() {
  return loadTasks(STORAGE_KEY, [
    { id: 1, title: 'Complete Mathematics homework', done: false, date: getTodayString() },
    { id: 2, title: 'Read Physics chapter 2', done: true, date: getTodayString() },
    { id: 3, title: 'Revise Chemistry notes', done: false, date: getTodayString() },
  ])
}

const CALC_FUNCS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'ln', 'sqrt']
const CALC_OP_MAP = { '−': '-', '×': '*', '÷': '/' }

function calcTokenize(source) {
  const tokens = []
  let i = 0
  while (i < source.length) {
    const ch = source[i]
    if (ch === ' ') { i += 1; continue }
    if (/[0-9.]/.test(ch)) {
      let j = i
      while (j < source.length && /[0-9.]/.test(source[j])) j += 1
      const text = source.slice(i, j)
      if (!/^\d*\.?\d*$/.test(text) || text === '.') throw new Error('number')
      tokens.push({ type: 'num', value: parseFloat(text) })
      i = j
    } else if (/[a-z]/.test(ch)) {
      let j = i
      while (j < source.length && /[a-z]/.test(source[j])) j += 1
      const name = source.slice(i, j)
      if (name === 'e') tokens.push({ type: 'num', value: Math.E })
      else if (CALC_FUNCS.includes(name)) tokens.push({ type: 'fn', value: name })
      else throw new Error('name')
      i = j
    } else if (ch === 'π') {
      tokens.push({ type: 'num', value: Math.PI })
      i += 1
    } else if (ch === '√') {
      tokens.push({ type: 'fn', value: 'sqrt' })
      i += 1
    } else if ('+−-×÷*/^%!()'.includes(ch)) {
      tokens.push({ type: 'op', value: CALC_OP_MAP[ch] || ch })
      i += 1
    } else {
      throw new Error('character')
    }
  }
  return tokens
}

function calcEvaluate(source, angle) {
  let open = 0
  for (const ch of source) {
    if (ch === '(') open += 1
    else if (ch === ')') open -= 1
  }
  if (open < 0) throw new Error('parenthesis')
  const tokens = calcTokenize(source + ')'.repeat(open))
  if (tokens.length === 0) throw new Error('empty')

  let pos = 0
  const peek = () => tokens[pos]
  const isOp = value => peek() && peek().type === 'op' && peek().value === value
  const toRad = value => (angle === 'deg' ? (value * Math.PI) / 180 : value)
  const fromRad = value => (angle === 'deg' ? (value * 180) / Math.PI : value)
  const clean = value => (Math.abs(value) < 1e-14 ? 0 : value)
  const startsOperand = () => {
    const token = peek()
    return !!token && (token.type === 'num' || token.type === 'fn' || (token.type === 'op' && token.value === '('))
  }
  const expectClose = () => {
    if (!isOp(')')) throw new Error('parenthesis')
    pos += 1
  }

  function applyFunction(name, a) {
    switch (name) {
      case 'sin': return clean(Math.sin(toRad(a)))
      case 'cos': return clean(Math.cos(toRad(a)))
      case 'tan':
        if (Math.abs(Math.cos(toRad(a))) < 1e-12) throw new Error('tan')
        return clean(Math.tan(toRad(a)))
      case 'asin':
        if (Math.abs(a) > 1) throw new Error('domain')
        return fromRad(Math.asin(a))
      case 'acos':
        if (Math.abs(a) > 1) throw new Error('domain')
        return fromRad(Math.acos(a))
      case 'atan': return fromRad(Math.atan(a))
      case 'log':
        if (a <= 0) throw new Error('domain')
        return Math.log10(a)
      case 'ln':
        if (a <= 0) throw new Error('domain')
        return Math.log(a)
      case 'sqrt':
        if (a < 0) throw new Error('domain')
        return Math.sqrt(a)
      default: throw new Error('function')
    }
  }

  function parseExpr() {
    let value = parseTerm()
    while (isOp('+') || isOp('-')) {
      const op = tokens[pos].value
      pos += 1
      const right = parseTerm()
      value = op === '+' ? value + right : value - right
    }
    return value
  }

  function parseTerm() {
    let value = parseUnary()
    while (true) {
      if (isOp('*') || isOp('/')) {
        const op = tokens[pos].value
        pos += 1
        const right = parseUnary()
        value = op === '*' ? value * right : value / right
      } else if (startsOperand()) {
        value *= parseUnary()
      } else {
        break
      }
    }
    return value
  }

  function parseUnary() {
    if (isOp('-')) { pos += 1; return -parseUnary() }
    if (isOp('+')) { pos += 1; return parseUnary() }
    return parsePower()
  }

  function parsePower() {
    const base = parsePostfix()
    if (isOp('^')) {
      pos += 1
      return Math.pow(base, parseUnary())
    }
    return base
  }

  function parsePostfix() {
    let value = parsePrimary()
    while (isOp('%') || isOp('!')) {
      const op = tokens[pos].value
      pos += 1
      if (op === '%') {
        value /= 100
      } else {
        if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error('factorial')
        let factorial = 1
        for (let k = 2; k <= value; k += 1) factorial *= k
        value = factorial
      }
    }
    return value
  }

  function parsePrimary() {
    const token = tokens[pos]
    if (!token) throw new Error('unexpected end')
    pos += 1
    if (token.type === 'num') return token.value
    if (token.type === 'fn') {
      let arg
      if (isOp('(')) {
        pos += 1
        arg = parseExpr()
        expectClose()
      } else {
        arg = parsePostfix()
      }
      return applyFunction(token.value, arg)
    }
    if (token.type === 'op' && token.value === '(') {
      const value = parseExpr()
      expectClose()
      return value
    }
    throw new Error('syntax')
  }

  const result = parseExpr()
  if (pos !== tokens.length) throw new Error('syntax')
  if (!Number.isFinite(result)) throw new Error('math')
  return result
}

function calcFormat(value) {
  const rounded = Number(Number(value).toPrecision(12))
  const safe = Object.is(rounded, -0) ? 0 : rounded
  const abs = Math.abs(safe)
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) {
    const [mantissa, exponent] = safe.toExponential(6).split('e')
    return `${Number(mantissa)}×10^${Number(exponent)}`
  }
  return String(safe)
}

const CALC_SCI_KEYS = [
  { label: 'sin', value: 'sin(', kind: 'fn' }, { label: 'cos', value: 'cos(', kind: 'fn' }, { label: 'tan', value: 'tan(', kind: 'fn' }, { label: '(', value: '(', kind: 'open' }, { label: ')', value: ')', kind: 'close' },
  { label: 'sin⁻¹', value: 'asin(', kind: 'fn' }, { label: 'cos⁻¹', value: 'acos(', kind: 'fn' }, { label: 'tan⁻¹', value: 'atan(', kind: 'fn' }, { label: 'π', value: 'π', kind: 'fn' }, { label: 'e', value: 'e', kind: 'fn' },
  { label: 'log', value: 'log(', kind: 'fn' }, { label: 'ln', value: 'ln(', kind: 'fn' }, { label: '√', value: '√(', kind: 'fn' }, { label: 'x²', value: '^2', kind: 'postop' }, { label: 'xʸ', value: '^', kind: 'binop' },
  { label: 'x!', value: '!', kind: 'postop' }, { label: 'x⁻¹', value: '^(-1)', kind: 'postop' }, { label: '10ˣ', value: '10^(', kind: 'fn' }, { label: 'eˣ', value: 'e^(', kind: 'fn' }, { label: 'ANS', action: 'ans' },
]

const CALC_PAD_KEYS = [
  { label: 'AC', action: 'clear', style: 'clear' }, { label: '⌫', action: 'back', style: 'clear' }, { label: '%', value: '%', kind: 'postop', style: 'op' }, { label: '÷', value: '÷', kind: 'binop', style: 'op' },
  { label: '7', value: '7', kind: 'digit' }, { label: '8', value: '8', kind: 'digit' }, { label: '9', value: '9', kind: 'digit' }, { label: '×', value: '×', kind: 'binop', style: 'op' },
  { label: '4', value: '4', kind: 'digit' }, { label: '5', value: '5', kind: 'digit' }, { label: '6', value: '6', kind: 'digit' }, { label: '−', value: '−', kind: 'binop', style: 'op' },
  { label: '1', value: '1', kind: 'digit' }, { label: '2', value: '2', kind: 'digit' }, { label: '3', value: '3', kind: 'digit' }, { label: '+', value: '+', kind: 'binop', style: 'op' },
  { label: '0', value: '0', kind: 'digit', style: 'wide' }, { label: '.', value: '.', kind: 'digit' }, { label: '=', action: 'equals', style: 'equals' },
]

function App({ currentUser = null, onLogout = null, onUpdateProfile = null, onExportSyncCode = null }) {
  const displayName = (currentUser?.name || 'Student').trim() || 'Student'
  const firstName = displayName.split(/\s+/)[0] || 'Student'
  const userInitial = displayName.charAt(0).toUpperCase() || 'S'

  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [syncCopied, setSyncCopied] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [profileNameDraft, setProfileNameDraft] = useState(displayName)
  const [profileGoalDraft, setProfileGoalDraft] = useState(currentUser?.goal || '')

  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('studentai_theme_v1')
      return THEMES.some(item => item.id === saved) ? saved : 'aurora'
    } catch { return 'aurora' }
  })
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem('studentai_theme_v1', theme) }
    catch (error) { console.error('Could not save theme:', error) }
  }, [theme])
  const [activePage, setActivePage] = useState('Dashboard')
  const [selectedDate, setSelectedDate] = useState(getTodayString)

  // Normal Daily Tasks
  const [tasks, setTasks] = useState(getInitialTasks)
  const [newTask, setNewTask] = useState('')
  const [taskDrafts, setTaskDrafts] = useState([])
  const [newTaskSubject, setNewTaskSubject] = useState('')
  const [selectedTaskDates, setSelectedTaskDates] = useState([])
  const [taskCalendarMonth, setTaskCalendarMonth] = useState(() => new Date())
  const [openTaskMenu, setOpenTaskMenu] = useState(null)
  const [showAllDailyTasks, setShowAllDailyTasks] = useState(false)
  const [dtFilter, setDtFilter] = useState('today')
  const [dtSubjectFilter, setDtSubjectFilter] = useState('All')
  const [dtSearch, setDtSearch] = useState('')

  const [calendarOpen, setCalendarOpen] = useState(false)
  const [currentMonth, setCurrentMonth] = useState(() => new Date())
  const [progressMonth, setProgressMonth] = useState(() => new Date())

  // Study hours tracker (saved from Stopwatch & Focus sessions)
  const [studyTotalSeconds, setStudyTotalSeconds] = useState(() => {
    const saved = Number(localStorage.getItem('studentai_study_seconds_v1') || 0)
    return Number.isFinite(saved) && saved > 0 ? saved : 0
  })
  useEffect(() => {
    try { localStorage.setItem('studentai_study_seconds_v1', String(studyTotalSeconds)) }
    catch (error) { console.error('Could not save study hours:', error) }
  }, [studyTotalSeconds])

  function formatStudyTime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }

  // Stopwatch & Focus Timer page
  const [swMode, setSwMode] = useState('timer')
  const [swTargetSeconds, setSwTargetSeconds] = useState(25 * 60)
  const [swRemainingSeconds, setSwRemainingSeconds] = useState(25 * 60)
  const [swElapsedSeconds, setSwElapsedSeconds] = useState(0)
  const [swRunning, setSwRunning] = useState(false)
  const [swFinished, setSwFinished] = useState(false)
  const [swFocusMode, setSwFocusMode] = useState(false)
  const [swLabel, setSwLabel] = useState('')
  const [swStudiedSeconds, setSwStudiedSeconds] = useState(0)

  useEffect(() => {
    if (!swRunning) return undefined
    const interval = window.setInterval(() => {
      setSwStudiedSeconds(value => value + 1)
      if (swMode === 'timer') {
        setSwRemainingSeconds(prev => {
          if (prev <= 1) {
            setSwRunning(false)
            setSwFinished(true)
            return 0
          }
          return prev - 1
        })
      } else {
        setSwElapsedSeconds(prev => prev + 1)
      }
    }, 1000)
    return () => window.clearInterval(interval)
  }, [swRunning, swMode])

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setSwFocusMode(false)
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  function enterFullScreenTimer() {
    setSwFocusMode(true)
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => { /* fallback to overlay */ })
    }
  }

  function exitFullScreenTimer() {
    setSwFocusMode(false)
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => { /* ignore */ })
    }
  }

  function setTimerParts(hours, minutes, seconds) {
    const safeH = Math.max(0, Math.min(12, Number(hours) || 0))
    const safeM = Math.max(0, Math.min(59, Number(minutes) || 0))
    const safeS = Math.max(0, Math.min(59, Number(seconds) || 0))
    const total = safeH * 3600 + safeM * 60 + safeS
    setSwRunning(false)
    setSwFinished(false)
    setSwTargetSeconds(total)
    setSwRemainingSeconds(total)
  }

  function applyTimerPreset(totalMinutes) {
    setTimerParts(Math.floor(totalMinutes / 60), totalMinutes % 60, 0)
  }

  function switchSwMode(nextMode) {
    setSwRunning(false)
    setSwFinished(false)
    setSwMode(nextMode)
  }

  function resetStopwatchPage() {
    setSwRunning(false)
    setSwFinished(false)
    if (swMode === 'timer') setSwRemainingSeconds(swTargetSeconds)
    else setSwElapsedSeconds(0)
  }

  function saveFocusSessionToProgress() {
    if (swRunning || swStudiedSeconds <= 0) return
    setStudyTotalSeconds(total => total + swStudiedSeconds)
    setSwStudiedSeconds(0)
  }

  // Calculator
  const [calcExpr, setCalcExpr] = useState('')
  const [calcLast, setCalcLast] = useState('')
  const [calcDone, setCalcDone] = useState(false)
  const [calcError, setCalcError] = useState(false)
  const [calcAngle, setCalcAngle] = useState('deg')
  const [calcShowSci, setCalcShowSci] = useState(() => window.innerWidth > 650)
  const [calcHistory, setCalcHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('studentai_calc_history_v1') || '[]')
      return Array.isArray(saved) ? saved.slice(0, 30) : []
    } catch { return [] }
  })

  useEffect(() => {
    try { localStorage.setItem('studentai_calc_history_v1', JSON.stringify(calcHistory)) }
    catch (error) { console.error('Could not save calculator history:', error) }
  }, [calcHistory])

  function calcAppend(value, kind) {
    let base = calcExpr
    const wasFinished = calcDone || calcError
    if (wasFinished) {
      base = calcDone && !calcError && (kind === 'binop' || kind === 'postop') ? calcExpr : ''
      setCalcDone(false)
      setCalcError(false)
      setCalcLast('')
    }
    if (value === '.' && (base.match(/[0-9.]*$/)?.[0] || '').includes('.')) return
    if (kind === 'binop') {
      if (base === '' && value !== '−') return
      if (/[+−×÷^]$/.test(base)) base = base.slice(0, -1)
    }
    if (kind === 'postop' && base === '') return
    setCalcExpr(base + value)
  }

  function calcClear() {
    setCalcExpr('')
    setCalcLast('')
    setCalcDone(false)
    setCalcError(false)
  }

  function calcBackspace() {
    if (calcDone || calcError) { calcClear(); return }
    const stripped = calcExpr.replace(/(?:a?sin|a?cos|a?tan|log|ln|√)\($/, '')
    setCalcExpr(stripped !== calcExpr ? stripped : calcExpr.slice(0, -1))
  }

  function calcEquals() {
    if (!calcExpr || calcDone) return
    try {
      const result = calcFormat(calcEvaluate(calcExpr, calcAngle))
      setCalcHistory(prev => [{ id: `${Date.now()}`, expr: calcExpr, result }, ...prev].slice(0, 30))
      setCalcLast(`${calcExpr} =`)
      setCalcExpr(result)
      setCalcDone(true)
    } catch {
      setCalcError(true)
      setCalcDone(false)
    }
  }

  function calcPressKey(key) {
    if (key.action === 'clear') calcClear()
    else if (key.action === 'back') calcBackspace()
    else if (key.action === 'equals') calcEquals()
    else if (key.action === 'ans') {
      const previous = calcHistory[0]?.result
      if (previous) calcAppend(previous.includes('×') ? `(${previous})` : previous, 'fn')
    } else calcAppend(key.value, key.kind)
  }

  useEffect(() => {
    if (activePage !== 'Calculator') return undefined
    const onKeyDown = event => {
      const tag = event.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.ctrlKey || event.metaKey || event.altKey) return
      if (tag === 'BUTTON' && event.key === 'Enter') return
      const key = event.key
      if (/^[0-9]$/.test(key) || key === '.') calcAppend(key, 'digit')
      else if (key === '+') calcAppend('+', 'binop')
      else if (key === '-') calcAppend('−', 'binop')
      else if (key === '*') calcAppend('×', 'binop')
      else if (key === '/') { event.preventDefault(); calcAppend('÷', 'binop') }
      else if (key === '^') calcAppend('^', 'binop')
      else if (key === '%') calcAppend('%', 'postop')
      else if (key === '!') calcAppend('!', 'postop')
      else if (key === '(') calcAppend('(', 'open')
      else if (key === ')') calcAppend(')', 'close')
      else if (key === 'Enter' || key === '=') { event.preventDefault(); calcEquals() }
      else if (key === 'Backspace') calcBackspace()
      else if (key === 'Escape') calcClear()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  let calcPreview = null
  if (calcExpr && !calcError) {
    try { calcPreview = calcFormat(calcEvaluate(calcExpr, calcAngle)) } catch { calcPreview = null }
  }
  const calcResultText = calcError ? 'Error' : calcDone ? calcExpr : (calcPreview ?? (calcExpr ? '' : '0'))

  // Weekly recurring study timetable
  const weekdays = [
    { value: 'Monday', short: 'Mon' }, { value: 'Tuesday', short: 'Tue' },
    { value: 'Wednesday', short: 'Wed' }, { value: 'Thursday', short: 'Thu' },
    { value: 'Friday', short: 'Fri' }, { value: 'Saturday', short: 'Sat' },
    { value: 'Sunday', short: 'Sun' },
  ]
  const [timetable, setTimetable] = useState(() => {
    try {
      const saved = localStorage.getItem('studentai_weekly_timetable_v1')
      const parsed = saved ? JSON.parse(saved) : []
      return Array.isArray(parsed) ? parsed : []
    } catch { return [] }
  })
  const [timetableView, setTimetableView] = useState('daily')
  const [selectedTimetableDay, setSelectedTimetableDay] = useState(
    () => weekdays[(new Date().getDay() + 6) % 7].value
  )
  const [showTimetableForm, setShowTimetableForm] = useState(false)
  const [editingTimetableId, setEditingTimetableId] = useState(null)
  const [timetableDraft, setTimetableDraft] = useState({ day: weekdays[(new Date().getDay() + 6) % 7].value, subject: '', start: '09:00', end: '10:00', color: '#2563eb', note: '' })

  useEffect(() => {
    try { localStorage.setItem('studentai_weekly_timetable_v1', JSON.stringify(timetable)) }
    catch (error) { console.error('Could not save timetable:', error) }
  }, [timetable])

  function saveTimetableSlot(event) {
    event.preventDefault()
    const { day, subject, start, end, color, note } = timetableDraft
    if (!subject.trim() || !day || !start || !end || end <= start) return
    const hasClash = timetable.some(slot => slot.day === day && slot.id !== editingTimetableId && start < slot.end && end > slot.start)
    if (hasClash && !window.confirm('This time overlaps another slot on the same day. Save anyway?')) return
    const slot = { id: editingTimetableId || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, day, subject: subject.trim(), start, end, color, note: note.trim() }
    setTimetable(prev => editingTimetableId ? prev.map(item => item.id === editingTimetableId ? slot : item) : [...prev, slot])
    setShowTimetableForm(false)
    setEditingTimetableId(null)
    setTimetableDraft({ day, subject: '', start: '09:00', end: '10:00', color: '#2563eb', note: '' })
  }

  function editTimetableSlot(slot) {
    setTimetableDraft({ day: slot.day, subject: slot.subject, start: slot.start, end: slot.end, color: slot.color || '#2563eb', note: slot.note || '' })
    setEditingTimetableId(slot.id)
    setShowTimetableForm(true)
  }

  function deleteTimetableSlot(id) {
    if (window.confirm('Delete this timetable slot?')) setTimetable(prev => prev.filter(slot => slot.id !== id))
  }

  // Save daily tasks
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
    } catch (error) {
      console.error('Could not save daily tasks:', error)
    }
  }, [tasks])

  // Normal task calculations
  const selectedTasks = tasks.filter(task => task.date === selectedDate)
  const completed = selectedTasks.filter(task => task.done).length
  const remaining = selectedTasks.filter(task => !task.done).length

  const progress = selectedTasks.length
    ? Math.round((completed / selectedTasks.length) * 100)
    : 0

  function addTaskDraft() {
    if (!newTask.trim()) return
    setTaskDrafts(prev => [...prev, newTask.trim()])
    setNewTask('')
  }

  function removeTaskDraft(index) {
    setTaskDrafts(prev => prev.filter((_, itemIndex) => itemIndex !== index))
  }

  function addTask(e) {
    e.preventDefault()

    const allTaskTitles = [...taskDrafts, newTask.trim()].filter(Boolean)
    if (allTaskTitles.length === 0 || selectedTaskDates.length === 0 || !newTaskSubject.trim()) return

    const timestamp = Date.now()
    const newTasks = selectedTaskDates.flatMap(date =>
      allTaskTitles.map((title, index) => ({
        id: `${timestamp}-${date}-${index}`,
        title,
        subject: newTaskSubject.trim(),
        done: false,
        date,
      }))
    )

    const savedIncludesToday = selectedTaskDates.includes(getTodayString())
    setTasks(prev => [...prev, ...newTasks])
    setNewTask('')
    setTaskDrafts([])
    setNewTaskSubject('')
    setSelectedTaskDates([])
    setShowAllDailyTasks(!savedIncludesToday)
    setDtFilter(savedIncludesToday ? 'today' : 'all')
    setActivePage('Daily Tasks')
    window.scrollTo({ top: 0 })
  }

  function toggleTask(id) {
    setTasks(prev =>
      prev.map(task =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    )
  }

  function completeTask(id) {
    setTasks(prev =>
      prev.map(task =>
        task.id === id ? { ...task, done: true } : task
      )
    )
  }

  function deleteTask(id) {
    setTasks(prev => prev.filter(task => task.id !== id))
  }

  // Calendar calculations
  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()

  const monthName = currentMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const calendarDays = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const todayString = getTodayString()

  function makeDateString(day) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  function changeMonth(amount) {
    setCurrentMonth(new Date(year, month + amount, 1))
  }

  // Multi-date calendar used by the Add New Task form
  const taskCalendarYear = taskCalendarMonth.getFullYear()
  const taskCalendarMonthIndex = taskCalendarMonth.getMonth()
  const taskCalendarMonthName = taskCalendarMonth.toLocaleDateString('en-US', {
    month: 'long', year: 'numeric'
  })
  const taskCalendarFirstDay = new Date(taskCalendarYear, taskCalendarMonthIndex, 1).getDay()
  const taskCalendarDaysInMonth = new Date(taskCalendarYear, taskCalendarMonthIndex + 1, 0).getDate()
  const taskCalendarDays = [
    ...Array(taskCalendarFirstDay).fill(null),
    ...Array.from({ length: taskCalendarDaysInMonth }, (_, index) => index + 1),
  ]

  function makeTaskDateString(day) {
    return `${taskCalendarYear}-${String(taskCalendarMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  function toggleTaskDate(dateValue) {
    setSelectedTaskDates(prev =>
      prev.includes(dateValue)
        ? prev.filter(date => date !== dateValue)
        : [...prev, dateValue].sort()
    )
  }

  const formattedDate = new Date(
    `${selectedDate}T00:00:00`
  ).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  // Filter & group daily tasks for the redesigned Daily Tasks page.
  const dtSubjects = ['All', ...Array.from(new Set(tasks.map(t => (t.subject || 'General').trim() || 'General')))]
  const dtFilteredTasks = tasks.filter(task => {
    const taskDate = task.date || todayString
    const taskSub = (task.subject || 'General').trim() || 'General'
    if (dtFilter === 'today' && taskDate !== todayString) return false
    if (dtFilter === 'pending' && task.done) return false
    if (dtFilter === 'done' && !task.done) return false
    if (dtSubjectFilter !== 'All' && taskSub !== dtSubjectFilter) return false
    if (dtSearch.trim()) {
      const q = dtSearch.trim().toLowerCase()
      if (!task.title.toLowerCase().includes(q) && !taskSub.toLowerCase().includes(q)) return false
    }
    return true
  })

  const groupedDailyTasks = Object.values(
    dtFilteredTasks.reduce((groups, task) => {
      const date = task.date || getTodayString()
      const subject = task.subject || 'General'
      const key = `${date}__${subject}`

      if (!groups[key]) groups[key] = { date, subject, tasks: [] }
      groups[key].tasks.push(task)
      return groups
    }, {})
  ).sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject))

  const visibleDailyTaskGroups = showAllDailyTasks
    ? groupedDailyTasks
    : groupedDailyTasks

  // Monthly progress calculations (normal tasks only)
  const graphYear = progressMonth.getFullYear()
  const graphMonth = progressMonth.getMonth()

  const graphMonthName = progressMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })

  const daysInGraphMonth = new Date(
    graphYear,
    graphMonth + 1,
    0
  ).getDate()

  const graphDays = Array.from(
    { length: daysInGraphMonth },
    (_, index) => {
      const day = index + 1
      const dateString = `${graphYear}-${String(graphMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

      const dayTasks = tasks.filter(task => task.date === dateString)
      const dayCompleted = dayTasks.filter(task => task.done).length
      const isFuture = dateString > todayString

      return {
        day,
        dateString,
        total: dayTasks.length,
        completed: dayCompleted,
        percentage:
          !isFuture && dayTasks.length > 0
            ? Math.round((dayCompleted / dayTasks.length) * 100)
            : null,
      }
    }
  )

  const graphRecordedDays = graphDays.filter(
    day => day.percentage !== null
  )

  // Timetable helpers
  const todayWeekday = weekdays[(new Date().getDay() + 6) % 7].value
  const TT_HOUR_HEIGHT = 56
  const toMinutes = time => { const [h, m] = time.split(':').map(Number); return h * 60 + m }
  const formatSlotTime = time => {
    const [h, m] = time.split(':').map(Number)
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
  }
  const formatHourLabel = hour => `${hour % 12 || 12} ${hour >= 12 ? 'PM' : 'AM'}`
  const formatDuration = mins => {
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`
  }
  const ttGridStartHour = 0
  const ttHours = Array.from({ length: 24 }, (_, i) => i)
  const ttTotalMinutes = timetable.reduce((sum, slot) => sum + (toMinutes(slot.end) - toMinutes(slot.start)), 0)
  const scrollToTimetableForm = () => setTimeout(() => document.getElementById('tt-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)

  // Progress page data
  const formatDateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const graphMonthKey = `${graphYear}-${String(graphMonth + 1).padStart(2, '0')}`
  const monthTasks = tasks.filter(task => (task.date || '').startsWith(graphMonthKey))
  const monthDone = monthTasks.filter(task => task.done).length
  const monthPastTasks = monthTasks.filter(task => task.date <= todayString)
  const monthRate = monthPastTasks.length
    ? Math.round((monthPastTasks.filter(task => task.done).length / monthPastTasks.length) * 100)
    : 0
  const subjectStats = Object.values(
    monthTasks.reduce((groups, task) => {
      const subject = task.subject || 'General'
      if (!groups[subject]) groups[subject] = { subject, total: 0, done: 0 }
      groups[subject].total += 1
      if (task.done) groups[subject].done += 1
      return groups
    }, {})
  ).sort((a, b) => b.total - a.total)
  const subjectColors = ['#2563eb', '#f59e0b', '#e11d48', '#16a34a', '#7c3aed', '#0891b2']
  const studyStreak = (() => {
    let count = 0
    const cursor = new Date()
    for (let i = 0; i < 365; i += 1) {
      const key = formatDateKey(cursor)
      const hasDone = tasks.some(task => task.date === key && task.done)
      if (hasDone) count += 1
      else if (key !== todayString) break
      cursor.setDate(cursor.getDate() - 1)
    }
    return count
  })()
  const studyHoursText = `${Math.floor(studyTotalSeconds / 3600)}h ${Math.floor((studyTotalSeconds % 3600) / 60)}m`

  // Daily Tasks page helpers
  const dtTodayTasks = tasks.filter(task => task.date === todayString)
  const dtTodayDone = dtTodayTasks.filter(task => task.done).length
  const dtOverdue = tasks.filter(task => task.date < todayString && !task.done).length
  const dtUpcoming = tasks.filter(task => task.date > todayString).length

  const currentHour = new Date().getHours()
  const greeting = currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening'

  const todayLong = new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const pageMeta = {
    Dashboard: { title: `${greeting}, ${firstName}`, sub: todayLong },
    Stopwatch: { title: 'Study Timer & Focus', sub: 'Set your timer and study distraction-free' },
    Quiz: { title: 'Maths Quiz', sub: 'Practice fast mental calculation' },
    Reminders: { title: 'Reminders', sub: 'Manage your exam & assignment alerts' },
    Friends: { title: 'Friends', sub: 'Study together — coming soon' },
    'Daily Tasks': { title: 'Daily Tasks', sub: 'Plan, track and finish your tasks' },
    'New Task': { title: 'Add New Task', sub: 'Choose dates, subject and write your tasks' },
    'AI Assistant': { title: 'AI Assistant', sub: 'Your personal study helper' },
    'Study Plan': { title: 'Study Plan', sub: '24-hour day-wise & weekly timetable' },
    Progress: { title: 'Progress', sub: 'See how consistent you have been' },
    Calculator: { title: 'Calculator', sub: 'Scientific calculator with history' },
  }
  const weekStart = new Date()
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
  const weekOverview = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart)
    day.setDate(weekStart.getDate() + index)
    const key = formatDateKey(day)
    const dayTasks = tasks.filter(task => task.date === key)
    const done = dayTasks.filter(task => task.done).length
    return {
      key,
      label: day.toLocaleDateString('en-US', { weekday: 'short' }),
      date: day.getDate(),
      total: dayTasks.length,
      done,
      pct: dayTasks.length ? Math.round((done / dayTasks.length) * 100) : 0,
      isToday: key === todayString,
    }
  })
  const weekTotal = weekOverview.reduce((sum, day) => sum + day.total, 0)
  const weekDone = weekOverview.reduce((sum, day) => sum + day.done, 0)
  const heroTitle = selectedTasks.length === 0
    ? 'A clear day ahead'
    : remaining === 0
      ? 'All tasks done!'
      : `${remaining} ${remaining === 1 ? 'task' : 'tasks'} left`
  const heroText = selectedTasks.length === 0
    ? 'Add your first task and start building your streak.'
    : remaining === 0
      ? 'Great work. Take a short break or plan the next day.'
      : `You have finished ${completed} of ${selectedTasks.length}. Keep the momentum going!`
  const sideTodayPercent = dtTodayTasks.length ? Math.round((dtTodayDone / dtTodayTasks.length) * 100) : 0

  useEffect(() => {
    if (!window.history.state?.page) {
      window.history.replaceState({ page: 'Dashboard' }, '')
    }
    const handlePopState = event => {
      const targetPage = event.state?.page || 'Dashboard'
      setActivePage(targetPage)
      setThemeMenuOpen(false)
      setCalendarOpen(false)
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => { /* ignore */ })
      }
      setSwFocusMode(false)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function openPage(page) {
    if (page !== activePage) {
      window.history.pushState({ page }, '')
    }
    setActivePage(page)
    setThemeMenuOpen(false)
    setProfileMenuOpen(false)
    window.scrollTo({ top: 0 })
  }

  function openNewTaskPage() {
    setSelectedTaskDates([todayString])
    setTaskCalendarMonth(new Date())
    setNewTask('')
    setTaskDrafts([])
    setNewTaskSubject('')
    openPage('New Task')
  }

  function cancelNewTaskPage() {
    setNewTask('')
    setTaskDrafts([])
    setNewTaskSubject('')
    setSelectedTaskDates([])
    openPage('Daily Tasks')
  }

  const tomorrowDate = new Date()
  tomorrowDate.setDate(tomorrowDate.getDate() + 1)
  const tomorrowString = formatDateKey(tomorrowDate)
  const quickSubjects = Array.from(
    new Set([
      ...tasks.map(task => (task.subject || '').trim()).filter(Boolean),
      'Mathematics',
      'Physics',
      'Chemistry',
      'English',
    ])
  ).slice(0, 6)
  const pendingTaskCount = taskDrafts.length + (newTask.trim() ? 1 : 0)
  const swHours = Math.floor(swTargetSeconds / 3600)
  const swMinutes = Math.floor((swTargetSeconds % 3600) / 60)
  const swSeconds = swTargetSeconds % 60
  const swDisplaySeconds = swMode === 'timer' ? swRemainingSeconds : swElapsedSeconds
  const swRingProgress = swMode === 'timer' && swTargetSeconds > 0
    ? Math.min(100, Math.round(((swTargetSeconds - swRemainingSeconds) / swTargetSeconds) * 100))
    : 0
  const swCanStart = swMode === 'stopwatch' || swRemainingSeconds > 0

  return (
    <div className="app">

      {/* SIDEBAR (desktop) */}
      <aside className="side">
        <div className="side-brand">
          <LogoMark />
          <div>
            <strong>StudentAI</strong>
            <small>{currentUser?.goal || 'Study planner'}</small>
          </div>
        </div>

        <p className="side-label">MENU</p>
        <nav className="side-nav">
          {navigation.map(item => (
            <button
              key={item.name}
              type="button"
              className={`side-link${activePage === item.name || (item.name === 'Daily Tasks' && activePage === 'New Task') || (item.name === 'Dashboard' && activePage === 'Stopwatch') ? ' active' : ''}`}
              onClick={() => openPage(item.name)}
            >
              <span className="side-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="side-today">
          <div className="side-today-top"><span>Today</span><b>{dtTodayDone}/{dtTodayTasks.length} done</b></div>
          <div className="side-bar"><div style={{ width: `${sideTodayPercent}%` }} /></div>
          <small>{studyHoursText} studied in total</small>
        </div>
      </aside>

      {/* BOTTOM NAVIGATION (phones only) */}
      <nav className="bottom-nav" aria-label="Main navigation">
        {navigation.map(item => (
          <button
            key={item.name}
            type="button"
            className={activePage === item.name || (item.name === 'Daily Tasks' && activePage === 'New Task') || (item.name === 'Dashboard' && activePage === 'Stopwatch') ? 'active' : ''}
            aria-label={item.name}
            onClick={() => openPage(item.name)}
          >
            <span className="bottom-nav-icon">{item.icon}</span>
            <span className="bottom-nav-label">{item.short}</span>
          </button>
        ))}
      </nav>

      {/* MAIN CONTENT */}
      <main className="main">

        {/* TOP HEADER */}
        <header className="page-header">
          <div className="page-header-text">
            <LogoMark className="logo-mark-sm header-logo" />
            <div>
              <h1>{activePage === 'Dashboard' ? <>{greeting}<span className="greet-name">, {firstName}</span></> : pageMeta[activePage].title}</h1>
              <p>{pageMeta[activePage].sub}</p>
            </div>
          </div>

          <div className="page-header-actions">
            {/* CALENDAR */}
            <div className="calendar-wrapper">
              <button
                className="calendar-trigger"
                type="button"
                onClick={() => setCalendarOpen(!calendarOpen)}
              >
                <span className="calendar-icon">
                  <svg
                    width="21"
                    height="21"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="5" width="18" height="16" rx="3" />
                    <path d="M16 3v4M8 3v4M3 10h18" />
                    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" />
                  </svg>
                </span>

                <span>
                  {new Date(`${selectedDate}T00:00:00`).toLocaleDateString(
                    'en-US',
                    { day: 'numeric', month: 'short' }
                  )}
                </span>
              </button>

              {calendarOpen && (
                <div className="calendar-popup">
                  <div className="calendar-heading">
                    <div>
                      <small>YOUR CALENDAR</small>
                      <h3>{monthName}</h3>
                    </div>

                    <div className="calendar-arrows">
                      <button type="button" onClick={() => changeMonth(-1)}>‹</button>
                      <button type="button" onClick={() => changeMonth(1)}>›</button>
                    </div>
                  </div>

                  <div className="calendar-grid">
                    {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
                      <div className="calendar-weekday" key={day}>
                        {day}
                      </div>
                    ))}

                    {calendarDays.map((day, index) => {
                      if (day === null) {
                        return <div key={`empty-${index}`} />
                      }

                      const dateValue = makeDateString(day)
                      const dayTasks = tasks.filter(
                        task => task.date === dateValue
                      )

                      const hasTasks = dayTasks.length > 0
                      const allCompleted =
                        hasTasks && dayTasks.every(task => task.done)
                      const hasPending =
                        hasTasks && dayTasks.some(task => !task.done)
                      const isPastDate = dateValue < todayString

                      let taskStatus = ''

                      if (allCompleted) {
                        taskStatus = 'completed'
                      } else if (hasPending && isPastDate) {
                        taskStatus = 'overdue'
                      } else if (hasPending) {
                        taskStatus = 'pending'
                      }

                      return (
                        <button
                          type="button"
                          key={day}
                          className={`calendar-day ${
                            selectedDate === dateValue ? 'selected' : ''
                          } ${todayString === dateValue ? 'today' : ''}`}
                          onClick={() => {
                            setSelectedDate(dateValue)
                            setCalendarOpen(false)
                          }}
                        >
                          {day}
                          {hasTasks && (
                            <span className={`calendar-task-dot ${taskStatus}`} />
                          )}
                        </button>
                      )
                    })}
                  </div>

                  <div className="calendar-footer">
                    <span>Selected date</span>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(todayString)
                        setCurrentMonth(new Date())
                        setCalendarOpen(false)
                      }}
                    >
                      Today
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="theme-wrapper">
              <button
                type="button"
                className="theme-trigger"
                aria-label="Change theme"
                title="Change theme"
                onClick={() => setThemeMenuOpen(open => !open)}
              >
                <NavIcon name="palette" />
              </button>
              {themeMenuOpen && (
                <>
                  <div className="popup-backdrop" onClick={() => setThemeMenuOpen(false)} />
                  <div className="theme-menu">
                    <p>Choose theme</p>
                    {THEMES.map(item => (
                      <button
                        type="button"
                        key={item.id}
                        className={`theme-option${theme === item.id ? ' active' : ''}`}
                        onClick={() => { setTheme(item.id); setThemeMenuOpen(false) }}
                      >
                        <span className="theme-swatch" style={{ background: item.swatch }} />
                        {item.name}
                        {theme === item.id && <i>✓</i>}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="profile-wrapper">
              <button
                type="button"
                className="profile"
                aria-label="Account menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setProfileNameDraft(displayName)
                  setProfileGoalDraft(currentUser?.goal || '')
                  setEditingProfile(false)
                  setThemeMenuOpen(false)
                  setProfileMenuOpen(open => !open)
                }}
              >
                <span className="avatar">{userInitial}</span>
                <span className="profile-name">{firstName}</span>
              </button>

              {profileMenuOpen && (
                <>
                  <div className="popup-backdrop" onClick={() => setProfileMenuOpen(false)} />
                  <div className="profile-menu">
                    <div className="profile-menu-head">
                      <span className="avatar">{userInitial}</span>
                      <div>
                        <strong>{displayName}</strong>
                        <small>{currentUser?.identifier || 'Local workspace'}</small>
                        {currentUser?.goal && <em>{currentUser.goal}</em>}
                      </div>
                    </div>

                    {editingProfile ? (
                      <form
                        className="profile-edit-form"
                        onSubmit={event => {
                          event.preventDefault()
                          if (!profileNameDraft.trim()) return
                          onUpdateProfile?.({ name: profileNameDraft, goal: profileGoalDraft })
                          setEditingProfile(false)
                        }}
                      >
                        <input
                          value={profileNameDraft}
                          onChange={e => setProfileNameDraft(e.target.value)}
                          placeholder="Full name"
                          required
                        />
                        <input
                          value={profileGoalDraft}
                          onChange={e => setProfileGoalDraft(e.target.value)}
                          placeholder="Class / Exam goal"
                        />
                        <div className="profile-edit-actions">
                          <button type="submit" className="profile-save-btn">Save</button>
                          <button type="button" className="profile-cancel-btn" onClick={() => setEditingProfile(false)}>Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <div className="profile-menu-actions">
                        {onUpdateProfile && (
                          <button type="button" className="profile-action-btn" onClick={() => setEditingProfile(true)}>
                            Edit Profile
                          </button>
                        )}
                        {onExportSyncCode && (
                          <>
                            <button
                              type="button"
                              className="profile-action-btn"
                              onClick={() => {
                                const code = onExportSyncCode()
                                if (code && navigator.clipboard) {
                                  navigator.clipboard.writeText(code).then(() => {
                                    setSyncCopied(true)
                                    setTimeout(() => setSyncCopied(false), 2000)
                                  }).catch(() => { /* ignore */ })
                                }
                              }}
                            >
                              {syncCopied ? '✓ Sync Code Copied!' : '📋 Copy Device Sync Code'}
                            </button>
                            <button
                              type="button"
                              className="profile-action-btn"
                              onClick={() => {
                                const code = onExportSyncCode()
                                if (!code) return
                                const blob = new Blob([code], { type: 'text/plain' })
                                const url = URL.createObjectURL(blob)
                                const a = document.createElement('a')
                                a.href = url
                                a.download = `${firstName.toLowerCase()}-backup.studentai`
                                document.body.appendChild(a)
                                a.click()
                                a.remove()
                                URL.revokeObjectURL(url)
                              }}
                            >
                              💾 Download Account Backup
                            </button>
                          </>
                        )}
                        {onLogout && (
                          <button
                            type="button"
                            className="profile-action-btn danger"
                            onClick={() => {
                              setProfileMenuOpen(false)
                              onLogout()
                            }}
                          >
                            Log Out / Switch Account
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>


        {/* DASHBOARD PAGE */}
        {activePage === 'Dashboard' && (
          <div className="bento">
            <section className="hero-card hero-card-full">
              <div className="hero-copy">
                <span className="hero-eyebrow">{selectedDate === todayString ? "TODAY'S FOCUS" : formattedDate.toUpperCase()}</span>
                <h2>{heroTitle}</h2>
                <p>{heroText}</p>
                <div className="hero-chips">
                  <span>🔥 {studyStreak}-day streak</span>
                  <span>⏱ {studyHoursText} studied</span>
                  <span>✅ {completed}/{selectedTasks.length} done</span>
                </div>
                <div className="hero-actions">
                  <button
                    type="button"
                    className="hero-btn primary"
                    onClick={openNewTaskPage}
                  >
                    + Add Task
                  </button>
                  <button type="button" className="hero-btn ghost" onClick={() => openPage('Study Plan')}>Study Plan</button>
                </div>
              </div>
              <div className="hero-ring" style={{ '--task-progress': `${progress}%` }}>
                <div className="hero-ring-inner">
                  <strong>{progress}%</strong>
                  <span>complete</span>
                </div>
              </div>
            </section>

            <section className="stat-row">
              <div className="dash-stat">
                <span className="dash-stat-icon dash-icon-purple">📋</span>
                <div><small>Total tasks</small><strong>{selectedTasks.length}</strong></div>
              </div>
              <div className="dash-stat">
                <span className="dash-stat-icon dash-icon-green">✅</span>
                <div><small>Completed</small><strong>{completed}</strong></div>
              </div>
              <div className="dash-stat">
                <span className="dash-stat-icon dash-icon-orange">⏳</span>
                <div><small>Remaining</small><strong>{remaining}</strong></div>
              </div>
              <div className="dash-stat">
                <span className="dash-stat-icon dash-icon-pink">⏱</span>
                <div><small>Study time</small><strong className="dash-stat-time">{formatStudyTime(studyTotalSeconds)}</strong></div>
              </div>
            </section>

            <section className="glass-card quick-actions-card">
              <div className="card-head qa-head">
                <div>
                  <h2>Quick Actions</h2>
                  <p>Jump straight into your study tools</p>
                </div>
              </div>
              <div className="qa-grid">
                <button type="button" className="qa-card qa-timetable" onClick={() => openPage('Study Plan')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="18" height="18" x="3" y="4" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
                    </svg>
                  </span>
                  <strong>Timetable</strong>
                  <small>24h Study Plan</small>
                </button>

                <button type="button" className={`qa-card qa-timer${swRunning ? ' running' : ''}`} onClick={() => openPage('Stopwatch')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="13" r="8" />
                      <path d="M12 9v4l2.5 1.5M10 2h4M12 2v3" />
                    </svg>
                  </span>
                  <strong>Study Timer</strong>
                  <small>{swRunning ? formatStudyTime(swDisplaySeconds) : 'Stopwatch & Focus'}</small>
                </button>

                <button type="button" className="qa-card qa-quiz" onClick={() => openPage('Quiz')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                      <path d="M12 17h.01" />
                    </svg>
                  </span>
                  <strong>Quiz</strong>
                  <small>Maths Speed Game</small>
                </button>

                <button type="button" className="qa-card qa-reminders" onClick={() => openPage('Reminders')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                    </svg>
                  </span>
                  <strong>Reminders</strong>
                  <small>Deadlines &amp; alerts</small>
                </button>

                <button type="button" className="qa-card qa-friends" onClick={() => openPage('Friends')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </span>
                  <strong>Friends</strong>
                  <small>Study buddies</small>
                </button>

                <button type="button" className="qa-card qa-calc" onClick={() => openPage('Calculator')}>
                  <span className="qa-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="16" height="20" x="4" y="2" rx="2" />
                      <path d="M8 6h8M16 14v4M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
                    </svg>
                  </span>
                  <strong>Calculator</strong>
                  <small>Scientific calc</small>
                </button>
              </div>
            </section>

            <section className="glass-card tasks-card">
              <div className="card-head">
                <div>
                  <h2>{selectedDate === todayString ? "Today's Tasks" : 'Tasks'}</h2>
                  <p>{formattedDate}</p>
                </div>
                <button
                  type="button"
                  className="dash-add-btn"
                  onClick={openNewTaskPage}
                >
                  + Add Task
                </button>
              </div>

              <div className="dash-progress-line">
                <div className="dash-progress-track"><div className="dash-progress-fill" style={{ width: `${progress}%` }} /></div>
                <span>{progress}%</span>
              </div>

              {selectedTasks.length === 0 ? (
                <div className="dash-empty">
                  <span>🎯</span>
                  <p>No tasks for this day yet.</p>
                  <small>Add a task to start building your streak.</small>
                </div>
              ) : (
                <ul className="dash-task-list">
                  {selectedTasks.slice(0, 6).map(task => (
                    <DashboardTaskItem key={task.id} task={task} onComplete={completeTask} />
                  ))}
                </ul>
              )}

              {selectedTasks.length > 6 && (
                <button type="button" className="dash-more-link" onClick={() => openPage('Daily Tasks')}>
                  + {selectedTasks.length - 6} more tasks →
                </button>
              )}
            </section>

            <section className="glass-card week-card">
              <div className="card-head">
                <div>
                  <h2>This week</h2>
                  <p>Tap a day to see its tasks</p>
                </div>
                <span className="week-badge">{weekDone}/{weekTotal} tasks</span>
              </div>
              <div className="week-strip">
                {weekOverview.map(day => (
                  <button
                    type="button"
                    key={day.key}
                    className={`week-day${day.isToday ? ' today' : ''}${selectedDate === day.key ? ' selected' : ''}`}
                    onClick={() => setSelectedDate(day.key)}
                    title={day.total ? `${day.done} of ${day.total} tasks done` : 'No tasks'}
                  >
                    <span className="week-label">{day.label}</span>
                    <span className="week-bar">
                      <span className={day.total ? '' : 'empty'} style={{ height: `${day.total ? Math.max(day.pct, 10) : 8}%` }} />
                    </span>
                    <b>{day.date}</b>
                    <small>{day.total ? `${day.done}/${day.total}` : '-'}</small>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* MATHS QUIZ PAGE */}
        {activePage === 'Quiz' && (
          <MathsQuizPage onBack={() => openPage('Dashboard')} />
        )}

        {/* REMINDERS PAGE */}
        {activePage === 'Reminders' && (
          <RemindersPage onBack={() => openPage('Dashboard')} />
        )}

        {/* FRIENDS PLACEHOLDER PAGE */}
        {activePage === 'Friends' && (
          <section className="coming-page">
            <div className="nt-topbar">
              <button type="button" className="nt-back-btn" onClick={() => openPage('Dashboard')}>
                ← Back to Dashboard
              </button>
            </div>
            <div className="glass-card coming-card">
              <span className="coming-emoji" aria-hidden="true">👥</span>
              <h2>Friends — Coming Soon</h2>
              <p>Connect with study buddies and share goals here soon.</p>
              <button type="button" className="hero-btn primary" onClick={() => openPage('Dashboard')}>
                Back to Dashboard
              </button>
            </div>
          </section>
        )}

        {/* STOPWATCH & FOCUS MODE PAGE */}
        {activePage === 'Stopwatch' && (
          <section className="sw-page">
            <div className="sw-topbar">
              <button type="button" className="nt-back-btn" onClick={() => openPage('Dashboard')}>
                ← Back
              </button>
              <button
                type="button"
                className="sw-focus-btn"
                onClick={enterFullScreenTimer}
              >
                ⛶ Full Screen
              </button>
            </div>

            <div className="sw-card">
              <div className="sw-card-top">
                <div className="dt-tabs sw-mode-tabs">
                  <button type="button" className={swMode === 'timer' ? 'active' : ''} onClick={() => switchSwMode('timer')}>
                    Set Timer
                  </button>
                  <button type="button" className={swMode === 'stopwatch' ? 'active' : ''} onClick={() => switchSwMode('stopwatch')}>
                    Stopwatch
                  </button>
                </div>

                <input
                  type="text"
                  className="sw-label-input"
                  value={swLabel}
                  onChange={event => setSwLabel(event.target.value)}
                  placeholder="Session goal (e.g. Physics Ch. 3)"
                />
              </div>

              <div className="sw-stage">
                <div
                  className={`sw-ring${swRunning ? ' running' : ''}${swFinished ? ' finished' : ''}`}
                  style={{ '--sw-progress': `${swMode === 'timer' ? swRingProgress : (swRunning ? 100 : 0)}%` }}
                >
                  <div className="sw-ring-inner">
                    <span className="sw-status-tag">
                      {swFinished ? 'TIME IS UP' : swRunning ? (swMode === 'timer' ? 'COUNTING DOWN' : 'RUNNING') : (swMode === 'timer' ? 'TIMER READY' : 'STOPWATCH')}
                    </span>
                    <div className="sw-clock">{formatStudyTime(swDisplaySeconds)}</div>
                    {swLabel.trim() && <span className="sw-ring-goal">{swLabel.trim()}</span>}
                  </div>
                </div>

                {swMode === 'timer' && (
                  <div className="sw-setup">
                    <div className="sw-presets">
                      {[15, 25, 45, 60].map(mins => (
                        <button
                          type="button"
                          key={mins}
                          className={`nt-quick-chip${swTargetSeconds === mins * 60 ? ' active' : ''}`}
                          onClick={() => applyTimerPreset(mins)}
                        >
                          {mins} min
                        </button>
                      ))}
                    </div>

                    <div className="sw-time-inputs">
                      <label>
                        <span>Hours</span>
                        <input
                          type="number"
                          min="0"
                          max="12"
                          value={swHours}
                          disabled={swRunning}
                          onChange={event => setTimerParts(event.target.value, swMinutes, swSeconds)}
                        />
                      </label>
                      <label>
                        <span>Minutes</span>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={swMinutes}
                          disabled={swRunning}
                          onChange={event => setTimerParts(swHours, event.target.value, swSeconds)}
                        />
                      </label>
                      <label>
                        <span>Seconds</span>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={swSeconds}
                          disabled={swRunning}
                          onChange={event => setTimerParts(swHours, swMinutes, event.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="sw-controls">
                  <button
                    type="button"
                    className="sw-primary-btn"
                    disabled={!swRunning && !swCanStart}
                    onClick={() => {
                      if (swFinished) resetStopwatchPage()
                      setSwFinished(false)
                      setSwRunning(value => !value)
                    }}
                  >
                    {swRunning ? 'Pause' : swFinished ? 'Restart' : 'Start'}
                  </button>
                  <button type="button" className="new-task-cancel" onClick={resetStopwatchPage}>
                    Reset
                  </button>
                  {swStudiedSeconds > 0 && (
                    <button
                      type="button"
                      className="sw-save-btn"
                      disabled={swRunning}
                      onClick={saveFocusSessionToProgress}
                    >
                      + Save {formatStudyTime(swStudiedSeconds)} to Study Time
                    </button>
                  )}
                </div>
              </div>
            </div>

            {swFocusMode && (
              <div className="sw-focus-overlay" role="dialog" aria-modal="true" aria-label="Focus mode">
                <div className="sw-focus-head">
                  <button type="button" className="sw-focus-exit" onClick={exitFullScreenTimer}>
                    ← Back
                  </button>
                  <span className="sw-focus-pill">
                    <i className={swRunning ? 'live' : ''} /> FULL SCREEN FOCUS
                  </span>
                </div>

                <div className="sw-focus-center">
                  {swLabel.trim() && <p className="sw-focus-goal">{swLabel.trim()}</p>}
                  <div
                    className={`sw-ring sw-ring-lg${swRunning ? ' running' : ''}${swFinished ? ' finished' : ''}`}
                    style={{ '--sw-progress': `${swMode === 'timer' ? swRingProgress : (swRunning ? 100 : 0)}%` }}
                  >
                    <div className="sw-ring-inner">
                      <span className="sw-status-tag">
                        {swFinished ? 'SESSION COMPLETE ✨' : swRunning ? 'STAY FOCUSED' : 'PAUSED'}
                      </span>
                      <div className="sw-clock sw-clock-lg">{formatStudyTime(swDisplaySeconds)}</div>
                    </div>
                  </div>

                  <div className="sw-controls">
                    <button
                      type="button"
                      className="sw-primary-btn"
                      disabled={!swRunning && !swCanStart}
                      onClick={() => {
                        if (swFinished) resetStopwatchPage()
                        setSwFinished(false)
                        setSwRunning(value => !value)
                      }}
                    >
                      {swRunning ? 'Pause' : swFinished ? 'Restart' : 'Start'}
                    </button>
                    <button type="button" className="new-task-cancel" onClick={resetStopwatchPage}>
                      Reset
                    </button>
                  </div>
                </div>

                <p className="sw-focus-hint">Press Esc anytime to exit Focus Mode</p>
              </div>
            )}
          </section>
        )}

        {/* DAILY TASKS PAGE */}
        {activePage === 'Daily Tasks' && (
          <section className="dt-page">
            <div className="dt-stats">
              <div className="dt-stat dt-stat-purple">
                <span className="dt-stat-icon dash-icon-purple">📋</span>
                <div className="dt-stat-copy">
                  <small>Today&apos;s tasks</small>
                  <strong>{dtTodayTasks.length}</strong>
                </div>
              </div>
              <div className="dt-stat dt-stat-green">
                <span className="dt-stat-icon dash-icon-green">✅</span>
                <div className="dt-stat-copy">
                  <small>Done today</small>
                  <strong>{dtTodayDone}<i>/{dtTodayTasks.length}</i></strong>
                </div>
              </div>
              <div className="dt-stat dt-stat-pink">
                <span className="dt-stat-icon dash-icon-pink">⚠️</span>
                <div className="dt-stat-copy">
                  <small>Overdue</small>
                  <strong>{dtOverdue}</strong>
                </div>
              </div>
              <div className="dt-stat dt-stat-orange">
                <span className="dt-stat-icon dash-icon-orange">📅</span>
                <div className="dt-stat-copy">
                  <small>Upcoming</small>
                  <strong>{dtUpcoming}</strong>
                </div>
              </div>
            </div>

            <div className="glass-card dt-progress-banner">
              <div className="dt-progress-banner-top">
                <div>
                  <strong>Today&apos;s Completion</strong>
                  <small>{dtTodayTasks.length === 0 ? 'No tasks scheduled for today' : `${dtTodayDone} of ${dtTodayTasks.length} tasks finished`}</small>
                </div>
                <span className="dt-progress-pct">{dtTodayTasks.length ? Math.round((dtTodayDone / dtTodayTasks.length) * 100) : 0}%</span>
              </div>
              <div className="dash-progress-track">
                <div className="dash-progress-fill" style={{ width: `${dtTodayTasks.length ? Math.round((dtTodayDone / dtTodayTasks.length) * 100) : 0}%` }} />
              </div>
            </div>

            <div className="glass-card dt-toolbar">
              <div className="dt-toolbar-row">
                <div className="dt-tabs dt-toolbar-tabs">
                  <button type="button" className={dtFilter === 'today' ? 'active' : ''} onClick={() => setDtFilter('today')}>Today</button>
                  <button type="button" className={dtFilter === 'pending' ? 'active' : ''} onClick={() => setDtFilter('pending')}>Pending</button>
                  <button type="button" className={dtFilter === 'done' ? 'active' : ''} onClick={() => setDtFilter('done')}>Completed</button>
                  <button type="button" className={dtFilter === 'all' ? 'active' : ''} onClick={() => setDtFilter('all')}>All Dates</button>
                </div>

                <div className="dt-toolbar-right">
                  <input
                    type="search"
                    className="sm-search dt-search"
                    placeholder="Search tasks..."
                    value={dtSearch}
                    onChange={e => setDtSearch(e.target.value)}
                  />
                  <button type="button" className="dash-add-btn" onClick={openNewTaskPage}>
                    + New Task
                  </button>
                </div>
              </div>

              {dtSubjects.length > 1 && (
                <div className="nt-subject-chips">
                  {dtSubjects.map(sub => (
                    <button
                      key={sub}
                      type="button"
                      className={`nt-subject-chip${dtSubjectFilter === sub ? ' active' : ''}`}
                      onClick={() => setDtSubjectFilter(sub)}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="dt-board">
              {visibleDailyTaskGroups.length === 0 ? (
                <div className="glass-card dt-empty">
                  <span>📝</span>
                  <p>{dtFilter === 'today' ? 'No tasks for today. Tap + New Task to add one!' : 'No tasks match your current filter.'}</p>
                </div>
              ) : (
                visibleDailyTaskGroups.map(group => {
                  const key = `${group.date}__${group.subject}`
                  const total = group.tasks.length
                  const done = group.tasks.filter(task => task.done).length
                  const percent = Math.round((done / total) * 100)
                  const dateObj = new Date(`${group.date}T00:00:00`)
                  const isToday = group.date === todayString
                  const isOverdue = group.date < todayString && done < total

                  return (
                    <article className={`glass-card dt-board-card${done === total ? ' complete' : ''}`} key={key}>
                      <div className="dt-board-head">
                        <div className={`dt-date-badge${isToday ? ' today' : ''}`}>
                          <b>{dateObj.getDate()}</b>
                          <span>{dateObj.toLocaleDateString('en-US', { month: 'short' })}</span>
                        </div>
                        <div className="dt-group-info">
                          <div className="dt-group-title">
                            <strong>{group.subject}</strong>
                            {isToday && <i className="dt-chip today">Today</i>}
                            {isOverdue && <i className="dt-chip overdue">Overdue</i>}
                            {done === total && <i className="dt-chip done">Done ✓</i>}
                          </div>
                          <small>{dateObj.toLocaleDateString('en-US', { weekday: 'long' })} · {done}/{total} done</small>
                        </div>
                      </div>

                      <div className="dt-mini-track dt-board-track"><div style={{ width: `${percent}%` }} /></div>

                      <ul className="dt-board-list">
                        {group.tasks.map(task => (
                          <li className={`dt-task${task.done ? ' done' : ''}`} key={task.id}>
                            <label>
                              <input type="checkbox" checked={task.done} onChange={() => toggleTask(task.id)} />
                              <span>{task.title}</span>
                            </label>
                            <div className="dt-more-wrap">
                              <button
                                type="button"
                                className="dt-more-btn"
                                aria-label={`More options for ${task.title}`}
                                aria-expanded={openTaskMenu === task.id}
                                onClick={() => setOpenTaskMenu(openTaskMenu === task.id ? null : task.id)}
                              >
                                ⋮
                              </button>
                              {openTaskMenu === task.id && (
                                <div className="dt-more-menu">
                                  {!task.done && (
                                    <button
                                      type="button"
                                      className="dt-menu-complete"
                                      onClick={() => {
                                        completeTask(task.id)
                                        setOpenTaskMenu(null)
                                      }}
                                    >
                                      ✓ Complete
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="dt-menu-delete"
                                    onClick={() => {
                                      deleteTask(task.id)
                                      setOpenTaskMenu(null)
                                    }}
                                  >
                                    🗑 Delete
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </article>
                  )
                })
              )}
            </div>

            <button
              type="button"
              className="dt-fab"
              aria-label="Add new task"
              title="Add new task"
              onClick={openNewTaskPage}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </section>
        )}

        {/* NEW TASK PAGE */}
        {activePage === 'New Task' && (
          <section className="nt-page">
            <div className="nt-topbar">
              <button type="button" className="nt-back-btn" onClick={cancelNewTaskPage}>
                ← Back to Daily Tasks
              </button>
              <span className="nt-summary-pill">
                {selectedTaskDates.length} {selectedTaskDates.length === 1 ? 'date' : 'dates'} · {pendingTaskCount} {pendingTaskCount === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            <form className="nt-layout" onSubmit={addTask}>
              {/* LEFT: INLINE DATE PICKER */}
              <div className="nt-panel nt-date-panel">
                <div className="nt-panel-head">
                  <div>
                    <span className="nt-step-tag">STEP 1</span>
                    <h2>Select Date(s)</h2>
                  </div>
                  {selectedTaskDates.length > 0 && (
                    <button type="button" className="nt-clear-btn" onClick={() => setSelectedTaskDates([])}>
                      Clear
                    </button>
                  )}
                </div>

                <div className="nt-quick-dates">
                  <button
                    type="button"
                    className={`nt-quick-chip${selectedTaskDates.includes(todayString) ? ' active' : ''}`}
                    onClick={() => toggleTaskDate(todayString)}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`nt-quick-chip${selectedTaskDates.includes(tomorrowString) ? ' active' : ''}`}
                    onClick={() => toggleTaskDate(tomorrowString)}
                  >
                    Tomorrow
                  </button>
                </div>

                <div className="nt-inline-calendar">
                  <div className="calendar-heading">
                    <div>
                      <small>PICK ONE OR MORE DAYS</small>
                      <h3>{taskCalendarMonthName}</h3>
                    </div>
                    <div className="calendar-arrows">
                      <button type="button" aria-label="Previous month" onClick={() => setTaskCalendarMonth(new Date(taskCalendarYear, taskCalendarMonthIndex - 1, 1))}>‹</button>
                      <button type="button" aria-label="Next month" onClick={() => setTaskCalendarMonth(new Date(taskCalendarYear, taskCalendarMonthIndex + 1, 1))}>›</button>
                    </div>
                  </div>
                  <div className="calendar-grid">
                    {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
                      <div className="calendar-weekday" key={day}>{day}</div>
                    ))}
                    {taskCalendarDays.map((day, index) => {
                      if (day === null) return <div key={`task-empty-${index}`} />
                      const dateValue = makeTaskDateString(day)
                      const isSelected = selectedTaskDates.includes(dateValue)
                      const isToday = dateValue === todayString
                      return (
                        <button
                          type="button"
                          key={dateValue}
                          className={`calendar-day${isSelected ? ' selected' : ''}${isToday ? ' today' : ''}`}
                          onClick={() => toggleTaskDate(dateValue)}
                          aria-pressed={isSelected}
                        >
                          {day}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {selectedTaskDates.length > 0 ? (
                  <div className="new-task-chips">
                    {selectedTaskDates.map(date => (
                      <button type="button" key={date} className="new-task-chip" onClick={() => toggleTaskDate(date)} title="Remove date">
                        {new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} ✕
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="nt-empty-hint">Tap any date above to schedule your tasks.</p>
                )}
              </div>

              {/* RIGHT: SUBJECT & TASKS COMPOSER */}
              <div className="nt-panel nt-details-panel">
                <div className="nt-field">
                  <div className="nt-panel-head">
                    <div>
                      <span className="nt-step-tag">STEP 2</span>
                      <label htmlFor="new-task-subject">Subject</label>
                    </div>
                  </div>
                  <input
                    id="new-task-subject"
                    className="new-task-input"
                    value={newTaskSubject}
                    onChange={e => setNewTaskSubject(e.target.value)}
                    placeholder="e.g. Physics, Chemistry, Maths"
                  />
                  <div className="nt-subject-chips">
                    {quickSubjects.map(subject => (
                      <button
                        type="button"
                        key={subject}
                        className={`nt-subject-chip${newTaskSubject.trim().toLowerCase() === subject.toLowerCase() ? ' active' : ''}`}
                        onClick={() => setNewTaskSubject(subject)}
                      >
                        {subject}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="nt-field">
                  <div className="nt-panel-head">
                    <div>
                      <span className="nt-step-tag">STEP 3</span>
                      <label htmlFor="new-task-title">Write Task(s)</label>
                    </div>
                  </div>
                  <div className="nt-task-input-row">
                    <input
                      id="new-task-title"
                      className="new-task-input"
                      value={newTask}
                      onChange={e => setNewTask(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTaskDraft() } }}
                      placeholder="Write a task and press Enter..."
                    />
                    <button type="button" className="nt-add-draft-btn" onClick={addTaskDraft} disabled={!newTask.trim()}>
                      + Add
                    </button>
                  </div>

                  {taskDrafts.length > 0 && (
                    <ol className="nt-draft-list">
                      {taskDrafts.map((draft, index) => (
                        <li key={`${index}-${draft}`}>
                          <span className="nt-draft-num">{index + 1}</span>
                          <span className="nt-draft-text">{draft}</span>
                          <button type="button" onClick={() => removeTaskDraft(index)} aria-label={`Remove ${draft}`}>✕</button>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="nt-actions">
                  <button
                    type="submit"
                    className="new-task-save"
                    disabled={!(selectedTaskDates.length > 0 && newTaskSubject.trim() && pendingTaskCount > 0)}
                  >
                    Save {pendingTaskCount > 1 ? `All ${pendingTaskCount} Tasks` : 'Task'}
                  </button>
                  <button type="button" className="new-task-cancel" onClick={cancelNewTaskPage}>
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* AI ASSISTANT PAGE */}
        {activePage === 'AI Assistant' && (
          <AIAssistantPage
            tasks={tasks}
            timetable={timetable}
            studyTotalSeconds={studyTotalSeconds}
            studyStreak={studyStreak}
            todayString={todayString}
            todayWeekday={todayWeekday}
            onAddTasks={newItems => {
              const created = newItems.map((item, idx) => ({
                id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                title: String(item.title || '').trim(),
                subject: String(item.subject || 'General').trim() || 'General',
                done: false,
                date: item.date || todayString,
              })).filter(t => t.title)
              if (created.length) setTasks(prev => [...prev, ...created])
              return created.length
            }}
            onCompleteTaskByTitle={query => {
              const q = String(query || '').trim().toLowerCase()
              if (!q) return 0
              let count = 0
              setTasks(prev => prev.map(t => {
                if (!t.done && t.title.toLowerCase().includes(q)) {
                  count += 1
                  return { ...t, done: true }
                }
                return t
              }))
              return count
            }}
            onDeleteTaskByTitle={query => {
              const q = String(query || '').trim().toLowerCase()
              if (!q) return 0
              let count = 0
              setTasks(prev => prev.filter(t => {
                const match = t.title.toLowerCase().includes(q)
                if (match) count += 1
                return !match
              }))
              return count
            }}
            onAddTimetableSlots={slots => {
              const validDays = new Set(weekdays.map(w => w.value))
              const created = slots
                .filter(s => s && s.subject && s.start && s.end && s.end > s.start)
                .map((s, idx) => ({
                  id: `${Date.now()}-tt-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                  day: validDays.has(s.day) ? s.day : todayWeekday,
                  subject: String(s.subject).trim(),
                  start: s.start,
                  end: s.end,
                  color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color : '#6366f1',
                  note: String(s.note || '').trim(),
                }))
              if (created.length) setTimetable(prev => [...prev, ...created])
              return created.length
            }}
            onClearTimetableDay={dayName => {
              const target = dayName || todayWeekday
              setTimetable(prev => prev.filter(s => s.day !== target))
              return target
            }}
            onNavigate={pageName => {
              if (pageMeta[pageName]) openPage(pageName)
            }}
          />
        )}

        {/* STUDY PLAN PAGE */}
        {activePage === 'Study Plan' && (
          <section className="study-page">
            <div className="sp-mode-cards">
              <button
                type="button"
                className={`glass-card sp-mode-card${timetableView === 'daily' ? ' active' : ''}`}
                onClick={() => {
                  setTimetableView('daily')
                  setSelectedTimetableDay(todayWeekday)
                  setShowTimetableForm(false)
                }}
              >
                <span className="sp-mode-icon" aria-hidden="true">📅</span>
                <div>
                  <strong>Today&apos;s Plan</strong>
                  <small>{todayWeekday} · View &amp; build today&apos;s 24h plan</small>
                </div>
              </button>

              <button
                type="button"
                className={`glass-card sp-mode-card${timetableView === 'weekly' ? ' active' : ''}`}
                onClick={() => {
                  setTimetableView('weekly')
                  setShowTimetableForm(false)
                }}
              >
                <span className="sp-mode-icon" aria-hidden="true">🗓️</span>
                <div>
                  <strong>Weekly Schedule</strong>
                  <small>Full 7-day 24h routine</small>
                </div>
              </button>
            </div>

            <section className="tt-panel" id="weekly-timetable">
              <div className="tt-header">
                <div>
                  <span className="tt-eyebrow">{timetableView === 'daily' ? "TODAY'S 24-HOUR PLAN" : 'WEEKLY 24-HOUR SCHEDULE'}</span>
                  <h2>{timetableView === 'daily' ? `${todayWeekday}'s Plan` : 'Weekly Schedule'}</h2>
                  <p>{timetableView === 'daily' ? 'Only today’s study slots are shown here.' : 'Plan your routine across the whole week.'}</p>
                </div>
                <div className="tt-header-right">
                  <div className="tt-summary">
                    <small>{timetableView === 'daily' ? 'Planned today' : 'Planned per week'}</small>
                    <strong>
                      {timetableView === 'daily'
                        ? formatDuration(timetable.filter(s => s.day === todayWeekday).reduce((sum, s) => sum + (toMinutes(s.end) - toMinutes(s.start)), 0))
                        : (timetable.length ? formatDuration(ttTotalMinutes) : '0h')}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="tt-add-btn"
                    onClick={() => {
                      setEditingTimetableId(null)
                      setTimetableDraft({
                        day: timetableView === 'daily' ? todayWeekday : selectedTimetableDay,
                        subject: '',
                        start: '09:00',
                        end: '10:00',
                        color: '#2563eb',
                        note: '',
                      })
                      setShowTimetableForm(value => !value)
                      scrollToTimetableForm()
                    }}
                  >
                    {showTimetableForm ? '× Close' : timetableView === 'daily' ? "+ Make Today's Plan" : '+ Make Weekly Slot'}
                  </button>
                </div>
              </div>

              {showTimetableForm && (
                <form className="tt-form" id="tt-form" onSubmit={saveTimetableSlot}>
                  <div className="tt-form-title">
                    {editingTimetableId
                      ? 'Edit study slot'
                      : timetableView === 'daily'
                        ? `Add to ${todayWeekday}'s Plan`
                        : 'Add Weekly Study Slot'}
                  </div>

                  {timetableView === 'weekly' && (
                    <label>
                      Day
                      <select value={timetableDraft.day} onChange={e => setTimetableDraft(prev => ({ ...prev, day: e.target.value }))}>
                        {weekdays.map(day => <option key={day.value} value={day.value}>{day.value}</option>)}
                      </select>
                    </label>
                  )}

                  <label>
                    Subject
                    <input value={timetableDraft.subject} onChange={e => setTimetableDraft(prev => ({ ...prev, subject: e.target.value }))} placeholder="e.g. Mathematics" required />
                  </label>

                  <ClockTimePicker
                    label="Start Time"
                    value={timetableDraft.start}
                    onChange={nextStart => setTimetableDraft(prev => ({ ...prev, start: nextStart }))}
                  />

                  <ClockTimePicker
                    label="End Time"
                    value={timetableDraft.end}
                    onChange={nextEnd => setTimetableDraft(prev => ({ ...prev, end: nextEnd }))}
                  />

                  <label>Colour<input className="tt-color-input" type="color" value={timetableDraft.color} onChange={e => setTimetableDraft(prev => ({ ...prev, color: e.target.value }))} /></label>
                  <label className="tt-note-field">Notes (optional)<input value={timetableDraft.note} onChange={e => setTimetableDraft(prev => ({ ...prev, note: e.target.value }))} placeholder="Chapter, topic or reminder" /></label>
                  {timetableDraft.end <= timetableDraft.start && <p className="tt-warning">End time must be later than start time.</p>}
                  <div className="tt-form-actions">
                    <button type="submit" className="tt-save" disabled={!timetableDraft.subject.trim() || timetableDraft.end <= timetableDraft.start}>
                      {editingTimetableId ? 'Save Changes' : 'Save Slot'}
                    </button>
                    <button type="button" className="tt-cancel" onClick={() => { setShowTimetableForm(false); setEditingTimetableId(null) }}>Cancel</button>
                  </div>
                </form>
              )}

              {timetableView === 'daily' && (() => {
                const daySlots = timetable.filter(slot => slot.day === todayWeekday).sort((a, b) => a.start.localeCompare(b.start))
                return (
                  <div className="tt-day-view">
                    <div className="tt-24h-list">
                      {ttHours.map(hour => {
                        const hourStart = `${String(hour).padStart(2, '0')}:00`
                        const nextHour = `${String((hour + 1) % 24).padStart(2, '0')}:00`
                        const endHourForForm = hour === 23 ? '23:55' : nextHour
                        const hourSlots = daySlots.filter(slot => Math.floor(toMinutes(slot.start) / 60) === hour)
                        return (
                          <div className={`tt-24h-row${hourSlots.length ? ' has-slot' : ''}`} key={hour}>
                            <div className="tt-24h-label">{formatHourLabel(hour)}</div>
                            <div className="tt-24h-content">
                              {hourSlots.length > 0 ? (
                                hourSlots.map(slot => (
                                  <article className="tt-day-card tt-24h-card" key={slot.id} style={{ borderLeftColor: slot.color, background: `${slot.color}18` }}>
                                    <div>
                                      <strong>{slot.subject}</strong>
                                      <small style={{ color: slot.color }}>
                                        {formatSlotTime(slot.start)} – {formatSlotTime(slot.end)} ({formatDuration(toMinutes(slot.end) - toMinutes(slot.start))})
                                      </small>
                                      {slot.note && <p>{slot.note}</p>}
                                    </div>
                                    <div className="tt-day-actions">
                                      <button type="button" onClick={() => { editTimetableSlot(slot); scrollToTimetableForm() }}>Edit</button>
                                      <button type="button" onClick={() => deleteTimetableSlot(slot.id)}>Delete</button>
                                    </div>
                                  </article>
                                ))
                              ) : (
                                <button
                                  type="button"
                                  className="tt-24h-empty"
                                  onClick={() => {
                                    setEditingTimetableId(null)
                                    setTimetableDraft({
                                      day: todayWeekday,
                                      subject: '',
                                      start: hourStart,
                                      end: endHourForForm,
                                      color: '#2563eb',
                                      note: '',
                                    })
                                    setShowTimetableForm(true)
                                    scrollToTimetableForm()
                                  }}
                                >
                                  + Add slot for {formatHourLabel(hour)}
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })()}

              {timetableView === 'weekly' && (
                <div className="tt-scroll">
                  <div className="tt-grid">
                    <div className="tt-corner" />
                    {weekdays.map(day => (
                      <div key={day.value} className={`tt-day-head${day.value === todayWeekday ? ' today' : ''}`}>
                        <span>{day.short}</span>
                        {day.value === todayWeekday && <i>Today</i>}
                      </div>
                    ))}

                    <div className="tt-times">
                      {ttHours.map(hour => <div className="tt-time" key={hour} style={{ height: TT_HOUR_HEIGHT }}><span>{formatHourLabel(hour)}</span></div>)}
                    </div>

                    {weekdays.map(day => {
                      const daySlots = timetable.filter(slot => slot.day === day.value)
                      return (
                        <div key={day.value} className={`tt-col${day.value === todayWeekday ? ' today' : ''}`} style={{ height: ttHours.length * TT_HOUR_HEIGHT }}>
                          {ttHours.map(hour => <div className="tt-cell" key={hour} style={{ height: TT_HOUR_HEIGHT }} />)}
                          {daySlots.map(slot => {
                            const duration = toMinutes(slot.end) - toMinutes(slot.start)
                            const top = (toMinutes(slot.start) - ttGridStartHour * 60) * TT_HOUR_HEIGHT / 60
                            const height = Math.max(duration * TT_HOUR_HEIGHT / 60, 24)
                            return (
                              <div
                                key={slot.id}
                                className="tt-block"
                                role="button"
                                tabIndex={0}
                                title="Click to edit"
                                style={{ top, height: height - 2, borderLeftColor: slot.color, background: `${slot.color}22` }}
                                onClick={() => { editTimetableSlot(slot); scrollToTimetableForm() }}
                                onKeyDown={e => { if (e.key === 'Enter') { editTimetableSlot(slot); scrollToTimetableForm() } }}
                              >
                                <strong>{slot.subject}</strong>
                                {height >= 44 && <span style={{ color: slot.color }}>{formatSlotTime(slot.start)} – {formatSlotTime(slot.end)}</span>}
                                {height >= 70 && slot.note && <em>{slot.note}</em>}
                                <button type="button" className="tt-block-delete" aria-label={`Delete ${slot.subject}`} onClick={e => { e.stopPropagation(); deleteTimetableSlot(slot.id) }}>×</button>
                              </div>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </section>
          </section>
        )}

        {/* PROGRESS PAGE: NORMAL TASKS ONLY */}
        {activePage === 'Progress' && (
          <section className="pg-page">
            <div className="pg-stats">
              <div className="pg-stat">
                <span className="dash-stat-icon dash-icon-purple">🎯</span>
                <div><small>Completion rate</small><strong>{monthRate}%</strong><em>{graphMonthName}</em></div>
              </div>
              <div className="pg-stat">
                <span className="dash-stat-icon dash-icon-green">✅</span>
                <div><small>Tasks completed</small><strong>{monthDone}<i>/{monthTasks.length}</i></strong><em>this month</em></div>
              </div>
              <div className="pg-stat">
                <span className="dash-stat-icon dash-icon-orange">🔥</span>
                <div><small>Current streak</small><strong>{studyStreak}<i> {studyStreak === 1 ? 'day' : 'days'}</i></strong><em>days with a finished task</em></div>
              </div>
              <div className="pg-stat">
                <span className="dash-stat-icon dash-icon-pink">⏱</span>
                <div><small>Study time</small><strong className="pg-stat-small">{studyHoursText}</strong><em>added to progress</em></div>
              </div>
            </div>

            <div className="pg-card">
              <div className="pg-card-head">
                <div>
                  <h2>Daily Completion</h2>
                  <p>{graphRecordedDays.length} {graphRecordedDays.length === 1 ? 'day' : 'days'} with recorded tasks · tap a bar to see that day</p>
                </div>
                <div className="pg-month-nav">
                  <button type="button" aria-label="Previous month" onClick={() => setProgressMonth(new Date(graphYear, graphMonth - 1, 1))}>‹</button>
                  <span>{graphMonthName}</span>
                  <button type="button" aria-label="Next month" onClick={() => setProgressMonth(new Date(graphYear, graphMonth + 1, 1))}>›</button>
                </div>
              </div>

              <div className="pg-chart">
                <div className="pg-yaxis"><span>100%</span><span>50%</span><span>0%</span></div>
                <div className="pg-plot" style={{ gridTemplateColumns: `repeat(${daysInGraphMonth}, minmax(0, 1fr))` }}>
                  {graphDays.map(day => {
                    const level = day.percentage === null ? 'none' : day.percentage >= 80 ? 'high' : day.percentage >= 50 ? 'mid' : 'low'
                    return (
                      <button
                        type="button"
                        key={day.dateString}
                        className={`pg-day${selectedDate === day.dateString ? ' selected' : ''}${day.dateString === todayString ? ' today' : ''}`}
                        onClick={() => setSelectedDate(day.dateString)}
                        title={day.percentage === null ? `${day.day}: No tasks recorded` : `${day.day}: ${day.percentage}% (${day.completed}/${day.total} tasks)`}
                      >
                        <span className="pg-bar-area">
                          <span className={`pg-bar ${level}`} style={{ height: day.percentage === null ? '3px' : `${Math.max(day.percentage, 4)}%` }} />
                        </span>
                        <span className="pg-day-label">{day.day % 5 === 0 || day.day === 1 || day.day === daysInGraphMonth || day.dateString === todayString ? day.day : ''}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="pg-legend">
                <span><i className="high" /> 80% or more</span>
                <span><i className="mid" /> 50–79%</span>
                <span><i className="low" /> Below 50%</span>
                <span><i className="none" /> No tasks</span>
              </div>
            </div>

            <div className="pg-two">
              <div className="pg-card">
                <div className="pg-card-head">
                  <div>
                    <h2>Subject Breakdown</h2>
                    <p>Tasks by subject in {graphMonthName}</p>
                  </div>
                </div>
                {subjectStats.length === 0 ? (
                  <div className="pg-empty"><span>📚</span><p>No tasks in this month yet.</p></div>
                ) : (
                  <div className="pg-subjects">
                    {subjectStats.map((item, index) => {
                      const percent = Math.round((item.done / item.total) * 100)
                      const color = subjectColors[index % subjectColors.length]
                      return (
                        <div className="pg-subject" key={item.subject}>
                          <div className="pg-subject-top">
                            <strong><i style={{ background: color }} />{item.subject}</strong>
                            <span>{item.done}/{item.total} · {percent}%</span>
                          </div>
                          <div className="pg-subject-track"><div style={{ width: `${percent}%`, background: color }} /></div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="pg-card">
                <div className="pg-card-head">
                  <div>
                    <h2>Selected Day</h2>
                    <p>{formattedDate}</p>
                  </div>
                </div>
                <div className="pg-day-summary">
                  <div className="dash-ring" style={{ '--task-progress': `${progress}%` }}>
                    <div className="dash-ring-inner"><strong>{progress}%</strong></div>
                  </div>
                  <div className="pg-day-numbers">
                    <div><b>{selectedTasks.length}</b><span>Total</span></div>
                    <div><b className="good">{completed}</b><span>Done</span></div>
                    <div><b className="warn">{remaining}</b><span>Left</span></div>
                  </div>
                </div>
                {selectedTasks.length > 0 && (
                  <ul className="pg-day-list">
                    {selectedTasks.slice(0, 5).map(task => (
                      <li key={task.id} className={task.done ? 'done' : ''}>
                        <span>{task.done ? '✓' : '○'}</span>{task.title}
                      </li>
                    ))}
                    {selectedTasks.length > 5 && <li className="more">+ {selectedTasks.length - 5} more</li>}
                  </ul>
                )}
              </div>
            </div>

            <p className="pg-note">Progress is calculated from your Daily Tasks. Days without tasks show no percentage.</p>
          </section>
        )}

        {activePage === 'Calculator' && (
          <section className="calc-page">
            <div className="calc-card">
              <div className="calc-display">
                <div className="calc-topline">
                  <div className="calc-chips">
                    <button type="button" className="calc-chip" onClick={() => setCalcAngle(angle => (angle === 'deg' ? 'rad' : 'deg'))} title="Switch between degrees and radians">{calcAngle === 'deg' ? 'DEG' : 'RAD'}</button>
                    <button type="button" className={`calc-chip${calcShowSci ? ' on' : ''}`} onClick={() => setCalcShowSci(value => !value)}>Scientific</button>
                  </div>
                  <span className="calc-last">{calcLast}</span>
                </div>
                <div className="calc-expr">{calcDone ? '\u00A0' : (calcExpr || '\u00A0')}</div>
                <div className={`calc-result${calcError ? ' error' : ''}`}>{calcResultText || '\u00A0'}</div>
              </div>

              <div className="calc-keys" onMouseDown={event => event.preventDefault()}>
                {calcShowSci && (
                  <div className="calc-sci">
                    {CALC_SCI_KEYS.map(key => (
                      <button type="button" key={key.label} className="calc-key sci" onClick={() => calcPressKey(key)}>{key.label}</button>
                    ))}
                  </div>
                )}
                <div className="calc-pad">
                  {CALC_PAD_KEYS.map(key => (
                    <button type="button" key={key.label} className={`calc-key${key.style ? ` ${key.style}` : ''}`} onClick={() => calcPressKey(key)}>{key.label}</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="calc-history">
              <div className="calc-history-head">
                <h2>History</h2>
                {calcHistory.length > 0 && <button type="button" onClick={() => setCalcHistory([])}>Clear</button>}
              </div>
              {calcHistory.length === 0 ? (
                <div className="dt-empty"><span>🧮</span><p>Your calculations will appear here.</p></div>
              ) : (
                <ul className="calc-history-list">
                  {calcHistory.map(item => (
                    <li key={item.id}>
                      <button type="button" onClick={() => { setCalcExpr(item.expr); setCalcDone(false); setCalcError(false); setCalcLast('') }} title="Tap to reuse this expression">
                        <span>{item.expr}</span>
                        <b>= {item.result}</b>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="calc-tip">Tip: use your keyboard too. Enter is =, Backspace deletes and Esc clears. Tap any history item to reuse it.</p>
            </div>
          </section>
        )}

        <footer>
          Made for your growth. One day at a time. ✨
        </footer>

      </main>
    </div>
  )
}

export default App
