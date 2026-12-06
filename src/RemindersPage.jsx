import { useState, useEffect, useMemo } from 'react'

const REMINDERS_KEY = 'studentai_reminders_v1'
const CATEGORIES = ['Exam', 'Assignment', 'Class', 'Revision', 'Personal']

function getTodayKey() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function formatReminderTime(time) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

function formatReminderDate(dateStr) {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

export default function RemindersPage({ onBack }) {
  const todayKey = getTodayKey()
  const [reminders, setReminders] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(REMINDERS_KEY) || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayKey)
  const [time, setTime] = useState('09:00')
  const [category, setCategory] = useState('Exam')
  const [priority, setPriority] = useState('normal')
  const [filter, setFilter] = useState('upcoming')
  const [notifStatus, setNotifStatus] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders))
    } catch (err) {
      console.error('Could not save reminders:', err)
    }
  }, [reminders])

  function addReminder(e) {
    e.preventDefault()
    if (!title.trim() || !date) return
    const next = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim(),
      date,
      time: time || '09:00',
      category,
      priority,
      done: false,
      createdAt: new Date().toISOString(),
    }
    setReminders(prev => [next, ...prev])
    setTitle('')
  }

  function markDone(id) {
    setReminders(prev => prev.map(item => (item.id === id ? { ...item, done: true } : item)))
  }

  function deleteReminder(id) {
    setReminders(prev => prev.filter(item => item.id !== id))
  }

  async function enableAlerts() {
    if (typeof Notification === 'undefined') return
    try {
      const perm = await Notification.requestPermission()
      setNotifStatus(perm)
      if (perm === 'granted') {
        new Notification('StudentAI Reminders Enabled', {
          body: 'You will receive study & deadline alerts here.',
        })
      }
    } catch {
      // ignore permission errors
    }
  }

  const filteredReminders = useMemo(() => {
    return reminders
      .filter(item => {
        if (filter === 'upcoming') return !item.done && item.date >= todayKey
        if (filter === 'today') return item.date === todayKey
        if (filter === 'completed') return item.done
        return true
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  }, [reminders, filter, todayKey])

  const upcomingCount = reminders.filter(r => !r.done && r.date >= todayKey).length
  const todayCount = reminders.filter(r => !r.done && r.date === todayKey).length
  const overdueCount = reminders.filter(r => !r.done && r.date < todayKey).length

  return (
    <section className="rem-page">
      <div className="nt-topbar">
        <button type="button" className="nt-back-btn" onClick={onBack}>
          ← Back to Dashboard
        </button>
        {notifStatus !== 'unsupported' && notifStatus !== 'granted' && (
          <button type="button" className="nt-quick-chip" onClick={enableAlerts}>
            🔔 Enable Browser Alerts
          </button>
        )}
        {notifStatus === 'granted' && (
          <span className="nt-summary-pill">🔔 Alerts Active</span>
        )}
      </div>

      <div className="dt-stats">
        <div className="dt-stat dt-stat-purple">
          <span className="dt-stat-icon dash-icon-purple">🔔</span>
          <div className="dt-stat-copy">
            <small>Upcoming</small>
            <strong>{upcomingCount}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-orange">
          <span className="dt-stat-icon dash-icon-orange">📅</span>
          <div className="dt-stat-copy">
            <small>Due today</small>
            <strong>{todayCount}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-pink">
          <span className="dt-stat-icon dash-icon-pink">⚠️</span>
          <div className="dt-stat-copy">
            <small>Overdue</small>
            <strong>{overdueCount}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-green">
          <span className="dt-stat-icon dash-icon-green">✅</span>
          <div className="dt-stat-copy">
            <small>Completed</small>
            <strong>{reminders.filter(r => r.done).length}</strong>
          </div>
        </div>
      </div>

      <form className="glass-card rem-form" onSubmit={addReminder}>
        <div className="rem-form-head">
          <h3>Create Reminder</h3>
          <p>Set exam dates, assignment deadlines, or revision alerts.</p>
        </div>

        <div className="rem-form-grid">
          <label className="rem-field-wide">
            <span>Reminder Title</span>
            <input
              type="text"
              className="new-task-input"
              placeholder="e.g. Physics Unit Test, Submit Math Lab"
              value={title}
              onChange={e => setTitle(e.target.value)}
              required
            />
          </label>

          <label>
            <span>Date</span>
            <input
              type="date"
              className="new-task-input"
              value={date}
              onChange={e => setDate(e.target.value)}
              required
            />
          </label>

          <label>
            <span>Time</span>
            <input
              type="time"
              className="new-task-input"
              value={time}
              onChange={e => setTime(e.target.value)}
              required
            />
          </label>

          <label>
            <span>Category</span>
            <select
              className="new-task-input"
              value={category}
              onChange={e => setCategory(e.target.value)}
            >
              {CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </label>

          <label>
            <span>Priority</span>
            <select
              className="new-task-input"
              value={priority}
              onChange={e => setPriority(e.target.value)}
            >
              <option value="normal">Normal</option>
              <option value="high">High Priority</option>
            </select>
          </label>
        </div>

        <button type="submit" className="hero-btn primary rem-submit-btn" disabled={!title.trim()}>
          + Add Reminder
        </button>
      </form>

      <div className="glass-card rem-list-card">
        <div className="dt-tabs rem-tabs">
          <button type="button" className={filter === 'upcoming' ? 'active' : ''} onClick={() => setFilter('upcoming')}>Upcoming</button>
          <button type="button" className={filter === 'today' ? 'active' : ''} onClick={() => setFilter('today')}>Today</button>
          <button type="button" className={filter === 'completed' ? 'active' : ''} onClick={() => setFilter('completed')}>Completed</button>
          <button type="button" className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
        </div>

        {filteredReminders.length === 0 ? (
          <div className="dt-empty">
            <span>🔔</span>
            <p>No reminders in this view. Add one above to stay on track!</p>
          </div>
        ) : (
          <ul className="rem-list">
            {filteredReminders.map(item => {
              const isToday = item.date === todayKey
              const isOverdue = !item.done && item.date < todayKey
              return (
                <li className={`rem-item${item.done ? ' done' : ''}${item.priority === 'high' ? ' high' : ''}`} key={item.id}>
                  <div className="rem-item-main">
                    <div className="rem-item-badges">
                      <span className="dash-task-subject">{item.category}</span>
                      {item.priority === 'high' && <i className="dt-chip overdue">High</i>}
                      {isToday && !item.done && <i className="dt-chip today">Today</i>}
                      {isOverdue && <i className="dt-chip overdue">Overdue</i>}
                      {item.done && <i className="dt-chip done">Done ✓</i>}
                    </div>
                    <strong>{item.title}</strong>
                    <small>{formatReminderDate(item.date)} · {formatReminderTime(item.time)}</small>
                  </div>
                  <div className="rem-item-actions">
                    {!item.done && (
                      <button type="button" className="sm-act-btn primary" onClick={() => markDone(item.id)}>
                        ✓ Done
                      </button>
                    )}
                    <button type="button" className="sm-act-btn danger" onClick={() => deleteReminder(item.id)}>
                      Delete
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
