import { useState, useEffect, useRef, useCallback } from 'react'

const ROOMS_STORAGE_KEY = 'studentai_friend_rooms_v1'
const LOCAL_ROOMS_DATA_KEY = 'studentai_local_rooms_data_v1'
const REACTION_EMOJIS = ['🔥', '👍', '🎉', '💡']
const QUICK_STICKERS = [
  { label: '📚 Studying Now', text: '📚 Just started a focused study session!' },
  { label: '✅ Task Done!', text: '✅ Finished another task from my list!' },
  { label: '☕ 5m Break', text: '☕ Taking a quick 5-minute break, be right back!' },
  { label: '🆘 Need Help', text: '🆘 Anyone free to help me with a quick doubt?' },
]

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function makeLocalCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

function formatMsgTime(iso) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

async function callFriendsApi(payload) {
  try {
    const res = await fetch('/api/friends', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.status === 404 || res.status === 503) {
      return { unavailable: true, status: res.status }
    }
    const data = await res.json().catch(() => ({}))
    return { ...data, ok: res.ok, status: res.status }
  } catch {
    return { unavailable: true }
  }
}

export default function FriendsPage({
  onBack,
  currentUser,
  studyStreak,
  studyHoursText,
  todayDone,
  todayTotal,
  onStartFocusTimer,
}) {
  const myId = currentUser?.id || 'local-student'
  const myName = currentUser?.name || 'Student'

  const [savedRooms, setSavedRooms] = useState(() => loadJson(ROOMS_STORAGE_KEY, []))
  const [localRoomsMap, setLocalRoomsMap] = useState(() => loadJson(LOCAL_ROOMS_DATA_KEY, {}))
  const [activeRoom, setActiveRoom] = useState(null)
  const [cloudMode, setCloudMode] = useState(true)

  const [newRoomName, setNewRoomName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [roomError, setRoomError] = useState('')
  const [busy, setBusy] = useState(false)

  const [myStatus, setMyStatus] = useState('📚 Studying')
  const [chatInput, setChatInput] = useState('')
  const [copiedCode, setCopiedCode] = useState(false)

  const bottomRef = useRef(null)

  useEffect(() => {
    try { localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(savedRooms)) } catch { /* ignore */ }
  }, [savedRooms])

  useEffect(() => {
    try { localStorage.setItem(LOCAL_ROOMS_DATA_KEY, JSON.stringify(localRoomsMap)) } catch { /* ignore */ }
  }, [localRoomsMap])

  const myMemberPayload = useCallback(() => ({
    id: myId,
    name: myName,
    status: myStatus,
    streak: studyStreak,
    done: todayDone,
    total: todayTotal,
    hours: studyHoursText,
    updatedAt: new Date().toISOString(),
  }), [myId, myName, myStatus, studyStreak, todayDone, todayTotal, studyHoursText])

  const rememberRoom = useCallback(room => {
    setSavedRooms(prev => {
      const next = [{ code: room.code, name: room.name }, ...prev.filter(r => r.code !== room.code)]
      return next.slice(0, 10)
    })
  }, [])

  // Live polling when inside a cloud room
  useEffect(() => {
    if (!activeRoom || !cloudMode) return undefined
    const interval = window.setInterval(async () => {
      const res = await callFriendsApi({
        action: 'get',
        code: activeRoom.code,
        member: myMemberPayload(),
      })
      if (res.ok && res.room) {
        setActiveRoom(res.room)
      }
    }, 3000)
    return () => window.clearInterval(interval)
  }, [activeRoom, cloudMode, myMemberPayload])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeRoom?.messages?.length])

  async function handleCreateRoom(e) {
    e.preventDefault()
    if (busy) return
    const name = newRoomName.trim() || 'Study Squad'
    setRoomError('')
    setBusy(true)

    try {
      const member = myMemberPayload()
      const res = await callFriendsApi({ action: 'create', roomName: name, member })
      if (res.ok && res.room) {
        setCloudMode(true)
        setActiveRoom(res.room)
        rememberRoom(res.room)
        setNewRoomName('')
        return
      }
      if (!res.unavailable) {
        setRoomError(res.error || 'Could not create room.')
        return
      }

      // Local fallback when cloud KV is not configured yet
      setCloudMode(false)
      const code = makeLocalCode()
      const localRoom = {
        code,
        name,
        createdAt: new Date().toISOString(),
        members: [member],
        messages: [
          {
            id: `sys-${Date.now()}`,
            type: 'system',
            text: `${myName} created "${name}"! (Connect Vercel KV for live multi-device chat, or test all features right here.)`,
            createdAt: new Date().toISOString(),
            reactions: {},
          },
        ],
      }
      setLocalRoomsMap(prev => ({ ...prev, [code]: localRoom }))
      setActiveRoom(localRoom)
      rememberRoom(localRoom)
      setNewRoomName('')
    } finally {
      setBusy(false)
    }
  }

  async function openRoomByCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase()
    if (!code || busy) return
    setRoomError('')
    setBusy(true)

    try {
      const member = myMemberPayload()
      const res = await callFriendsApi({ action: 'join', code, member })
      if (res.ok && res.room) {
        setCloudMode(true)
        setActiveRoom(res.room)
        rememberRoom(res.room)
        setJoinCode('')
        return
      }
      if (!res.unavailable) {
        if (localRoomsMap[code]) {
          setCloudMode(false)
          setActiveRoom(localRoomsMap[code])
          setJoinCode('')
          return
        }
        setRoomError(res.error || 'Room not found.')
        return
      }

      if (localRoomsMap[code]) {
        setCloudMode(false)
        setActiveRoom(localRoomsMap[code])
        setJoinCode('')
      } else {
        setRoomError('Room not found on this device. Connect Vercel KV for cross-device rooms.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function sendRoomMessage(messageObj) {
    if (!activeRoom) return
    const member = myMemberPayload()

    if (cloudMode) {
      const res = await callFriendsApi({
        action: 'send',
        code: activeRoom.code,
        member,
        message: messageObj,
      })
      if (res.ok && res.room) {
        setActiveRoom(res.room)
        return
      }
    }

    const nextMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: messageObj.type || 'text',
      senderId: member.id,
      senderName: member.name,
      text: messageObj.text,
      meta: messageObj.meta || null,
      createdAt: new Date().toISOString(),
      reactions: {},
    }
    const updated = {
      ...activeRoom,
      members: [member, ...(activeRoom.members || []).filter(m => m.id !== member.id)],
      messages: [...(activeRoom.messages || []), nextMsg].slice(-80),
    }
    setActiveRoom(updated)
    setLocalRoomsMap(prev => ({ ...prev, [activeRoom.code]: updated }))
  }

  async function handleReact(messageId, emoji) {
    if (!activeRoom) return
    if (cloudMode) {
      const res = await callFriendsApi({
        action: 'react',
        code: activeRoom.code,
        messageId,
        emoji,
      })
      if (res.ok && res.room) {
        setActiveRoom(res.room)
        return
      }
    }

    const updated = {
      ...activeRoom,
      messages: (activeRoom.messages || []).map(msg => {
        if (msg.id !== messageId) return msg
        const reactions = { ...(msg.reactions || {}) }
        reactions[emoji] = (reactions[emoji] || 0) + 1
        return { ...msg, reactions }
      }),
    }
    setActiveRoom(updated)
    setLocalRoomsMap(prev => ({ ...prev, [activeRoom.code]: updated }))
  }

  function shareProgressCard() {
    sendRoomMessage({
      type: 'progress',
      text: `${myName} shared their study progress!`,
      meta: {
        streak: studyStreak,
        hours: studyHoursText,
        done: todayDone,
        total: todayTotal,
      },
    })
  }

  function startGroupChallenge() {
    sendRoomMessage({
      type: 'challenge',
      text: `⚡ ${myName} started a 25-minute Focus Sprint! Who's joining?`,
      meta: { minutes: 25 },
    })
  }

  function copyRoomCode() {
    if (!activeRoom || !navigator.clipboard) return
    navigator.clipboard.writeText(activeRoom.code).then(() => {
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 1800)
    }).catch(() => { /* ignore */ })
  }

  if (!activeRoom) {
    return (
      <section className="fr-page">
        <div className="nt-topbar">
          <button type="button" className="nt-back-btn" onClick={onBack}>
            ← Back to Dashboard
          </button>
        </div>

        <div className="fr-lobby-grid">
          <form className="glass-card fr-lobby-card" onSubmit={handleCreateRoom}>
            <span className="fr-eyebrow">NEW STUDY ROOM</span>
            <h2>Create a Squad</h2>
            <p>Make a private study room, get a 6-letter code, and invite your friends to chat &amp; study together.</p>
            <input
              type="text"
              className="new-task-input"
              placeholder="Room name (e.g. JEE Night Squad)"
              value={newRoomName}
              onChange={e => setNewRoomName(e.target.value)}
            />
            <button type="submit" className="hero-btn primary" disabled={busy}>
              {busy ? 'Creating...' : '+ Create Study Room'}
            </button>
          </form>

          <form
            className="glass-card fr-lobby-card"
            onSubmit={e => {
              e.preventDefault()
              openRoomByCode(joinCode)
            }}
          >
            <span className="fr-eyebrow">JOIN FRIENDS</span>
            <h2>Enter Room Code</h2>
            <p>Got a 6-character code from a friend? Paste it below to jump straight into their room.</p>
            <input
              type="text"
              className="new-task-input fr-code-input"
              placeholder="e.g. JEE42A"
              maxLength={8}
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase())}
              required
            />
            <button type="submit" className="hero-btn primary" disabled={busy || !joinCode.trim()}>
              {busy ? 'Joining...' : 'Join Room →'}
            </button>
          </form>
        </div>

        {roomError && <div className="ai-error-bar">⚠️ {roomError}</div>}

        {savedRooms.length > 0 && (
          <div className="glass-card fr-recent-card">
            <h3>Your Recent Rooms</h3>
            <div className="fr-recent-list">
              {savedRooms.map(r => (
                <button
                  key={r.code}
                  type="button"
                  className="fr-recent-item"
                  onClick={() => openRoomByCode(r.code)}
                >
                  <div>
                    <strong>{r.name}</strong>
                    <small>Code: {r.code}</small>
                  </div>
                  <span>Open →</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="fr-page">
      <div className="glass-card fr-room-shell">
        <header className="fr-room-head">
          <div className="fr-room-left">
            <button type="button" className="nt-back-btn fr-leave-btn" onClick={() => setActiveRoom(null)}>
              ← Rooms
            </button>
            <div>
              <h2>{activeRoom.name}</h2>
              <small>{(activeRoom.members || []).length} member(s) · {cloudMode ? 'Live Cloud Sync' : 'Local Room'}</small>
            </div>
          </div>

          <div className="fr-room-right">
            <select
              className="fr-status-select"
              aria-label="Your status"
              value={myStatus}
              onChange={e => setMyStatus(e.target.value)}
            >
              <option value="📚 Studying">📚 Studying</option>
              <option value="🔥 Grinding">🔥 Grinding</option>
              <option value="☕ Break">☕ Break</option>
              <option value="✅ Free">✅ Free</option>
            </select>
            <button type="button" className="nt-quick-chip active" onClick={copyRoomCode}>
              {copiedCode ? '✓ Copied!' : `Code: ${activeRoom.code} 📋`}
            </button>
          </div>
        </header>

        <div className="fr-members-strip">
          {(activeRoom.members || []).map(member => (
            <div className="fr-member-pill" key={member.id}>
              <span className="fr-member-avatar">{(member.name || 'S').charAt(0).toUpperCase()}</span>
              <div>
                <strong>{member.name}{member.id === myId ? ' (You)' : ''}</strong>
                <small>{member.status || '📚 Studying'} · 🔥 {member.streak || 0}d · ✅ {member.done || 0}/{member.total || 0}</small>
              </div>
            </div>
          ))}
        </div>

        <div className="fr-action-bar">
          <button type="button" className="nt-quick-chip" onClick={shareProgressCard}>
            📊 Share My Progress
          </button>
          <button type="button" className="nt-quick-chip" onClick={startGroupChallenge}>
            ⚡ 25m Focus Challenge
          </button>
          {QUICK_STICKERS.map(st => (
            <button
              key={st.label}
              type="button"
              className="nt-subject-chip"
              onClick={() => sendRoomMessage({ type: 'text', text: st.text })}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="fr-messages">
          {(activeRoom.messages || []).map(msg => {
            if (msg.type === 'system') {
              return (
                <div className="fr-sys-msg" key={msg.id}>
                  <span>{msg.text}</span>
                </div>
              )
            }
            const isMe = msg.senderId === myId
            return (
              <div className={`fr-msg${isMe ? ' me' : ''}`} key={msg.id}>
                <div className="fr-msg-head">
                  <strong>{isMe ? 'You' : msg.senderName}</strong>
                  <small>{formatMsgTime(msg.createdAt)}</small>
                </div>

                {msg.type === 'progress' && msg.meta ? (
                  <div className="fr-special-card fr-progress-card">
                    <strong>📊 {msg.senderName}&apos;s Study Stats</strong>
                    <div className="fr-stats-chips">
                      <span>🔥 {msg.meta.streak}d streak</span>
                      <span>⏱ {msg.meta.hours}</span>
                      <span>✅ {msg.meta.done}/{msg.meta.total} tasks</span>
                    </div>
                  </div>
                ) : msg.type === 'challenge' ? (
                  <div className="fr-special-card fr-challenge-card">
                    <strong>{msg.text}</strong>
                    {onStartFocusTimer && (
                      <button type="button" className="dash-add-btn" onClick={onStartFocusTimer}>
                        Join 25m Timer →
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="fr-msg-text">{msg.text}</p>
                )}

                <div className="fr-react-row">
                  {Object.entries(msg.reactions || {}).map(([emoji, count]) => (
                    <button
                      key={emoji}
                      type="button"
                      className="fr-react-pill active"
                      onClick={() => handleReact(msg.id, emoji)}
                    >
                      {emoji} {count}
                    </button>
                  ))}
                  <div className="fr-react-add">
                    {REACTION_EMOJIS.map(emoji => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleReact(msg.id, emoji)}
                        title={`React with ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        <form
          className="ai-composer"
          onSubmit={e => {
            e.preventDefault()
            if (!chatInput.trim()) return
            sendRoomMessage({ type: 'text', text: chatInput.trim() })
            setChatInput('')
          }}
        >
          <input
            type="text"
            className="ai-composer-input fr-chat-input"
            placeholder="Message your study squad..."
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
          />
          <button type="submit" className="ai-send-btn" disabled={!chatInput.trim()}>
            Send ↑
          </button>
        </form>
      </div>
    </section>
  )
}
