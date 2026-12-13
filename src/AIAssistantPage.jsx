import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react'

const CHAT_STORAGE_KEY = 'studentai_ai_chat_v1'
const AI_CONFIG_KEY = 'studentai_ai_config_v1'
const REMINDERS_KEY = 'studentai_reminders_v1'
const QUIZ_BEST_KEY = 'studentai_maths_quiz_best_v1'

let msgSeq = 0
function nextMessageId(suffix) {
  msgSeq += 1
  return `${Date.now()}-${msgSeq}-${suffix}`
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function formatTime12(time) {
  if (!time) return ''
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}

function buildStudentContext({ tasks, timetable, studyTotalSeconds, studyStreak, todayString, todayWeekday }) {
  const reminders = loadJson(REMINDERS_KEY, [])
  const quizBest = loadJson(QUIZ_BEST_KEY, { score: 0, streak: 0 })

  const todayTasks = tasks.filter(t => t.date === todayString)
  const pendingToday = todayTasks.filter(t => !t.done)
  const doneToday = todayTasks.filter(t => t.done)
  const overdueTasks = tasks.filter(t => t.date < todayString && !t.done)
  const upcomingTasks = tasks.filter(t => t.date > todayString && !t.done)

  const todayPlan = timetable
    .filter(s => s.day === todayWeekday)
    .sort((a, b) => a.start.localeCompare(b.start))

  const activeReminders = reminders
    .filter(r => !r.done)
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '').localeCompare(b.time || ''))

  const hours = Math.floor(studyTotalSeconds / 3600)
  const mins = Math.floor((studyTotalSeconds % 3600) / 60)

  const lines = [
    `Current Date: ${todayString} (${todayWeekday})`,
    `Study Streak: ${studyStreak} day(s)`,
    `Total Study Time Logged: ${hours}h ${mins}m`,
    `Maths Quiz Best Score: ${quizBest.score || 0}, Best Streak: ${quizBest.streak || 0}`,
    '',
    `TODAY'S TASKS (${doneToday.length}/${todayTasks.length} completed):`,
    ...(todayTasks.length
      ? todayTasks.map(t => `- [${t.done ? 'DONE' : 'PENDING'}] ${t.title} (${t.subject || 'General'})`)
      : ['- No tasks scheduled for today.']),
    '',
    `OVERDUE TASKS (${overdueTasks.length}):`,
    ...(overdueTasks.length
      ? overdueTasks.slice(0, 10).map(t => `- ${t.title} (${t.subject || 'General'}, due ${t.date})`)
      : ['- None']),
    '',
    `UPCOMING TASKS (${upcomingTasks.length}):`,
    ...(upcomingTasks.length
      ? upcomingTasks.slice(0, 10).map(t => `- ${t.title} (${t.subject || 'General'}, on ${t.date})`)
      : ['- None']),
    '',
    `TODAY'S TIMETABLE (${todayWeekday}):`,
    ...(todayPlan.length
      ? todayPlan.map(s => `- ${formatTime12(s.start)} to ${formatTime12(s.end)}: ${s.subject}${s.note ? ` (${s.note})` : ''}`)
      : ['- No study slots set for today.']),
    '',
    `WEEKLY TIMETABLE SUMMARY (${timetable.length} total slots):`,
    ...(timetable.length
      ? timetable.slice(0, 20).map(s => `- ${s.day}: ${formatTime12(s.start)}-${formatTime12(s.end)} ${s.subject}`)
      : ['- Empty weekly schedule.']),
    '',
    `ACTIVE REMINDERS (${activeReminders.length}):`,
    ...(activeReminders.length
      ? activeReminders.slice(0, 10).map(r => `- ${r.title} [${r.category || 'General'}, ${r.priority || 'normal'}] on ${r.date} at ${formatTime12(r.time)}`)
      : ['- No active reminders.']),
  ]

  return {
    summaryText: lines.join('\n'),
    pendingToday,
    doneToday,
    todayTasks,
    overdueTasks,
    upcomingTasks,
    todayPlan,
    activeReminders,
    studyHoursText: `${hours}h ${mins}m`,
    quizBest,
  }
}

function addReminderToStorage(rem, defaultDate) {
  const existing = loadJson(REMINDERS_KEY, [])
  const next = {
    id: `${Date.now()}-rem-${Math.random().toString(36).slice(2, 6)}`,
    title: String(rem.title || '').trim(),
    date: rem.date || defaultDate,
    time: rem.time || '09:00',
    category: rem.category || 'Exam',
    priority: rem.priority === 'high' ? 'high' : 'normal',
    done: false,
    createdAt: new Date().toISOString(),
  }
  if (!next.title) return false
  try {
    localStorage.setItem(REMINDERS_KEY, JSON.stringify([next, ...existing]))
    return true
  } catch {
    return false
  }
}

function executeActionObject(act, handlers, defaults) {
  if (!act || !act.type) return null
  if (act.type === 'add_tasks' && Array.isArray(act.tasks)) {
    const added = handlers.onAddTasks?.(act.tasks) || 0
    if (added > 0) return `Added ${added} task${added > 1 ? 's' : ''}`
  } else if (act.type === 'complete_task' && act.title) {
    const count = handlers.onCompleteTaskByTitle?.(act.title) || 0
    if (count > 0) return `Completed ${count} task${count > 1 ? 's' : ''}`
  } else if (act.type === 'delete_task' && act.title) {
    const count = handlers.onDeleteTaskByTitle?.(act.title) || 0
    if (count > 0) return `Deleted ${count} task${count > 1 ? 's' : ''}`
  } else if (act.type === 'add_timetable_slots' && Array.isArray(act.slots)) {
    const added = handlers.onAddTimetableSlots?.(act.slots) || 0
    if (added > 0) return `Added ${added} timetable slot${added > 1 ? 's' : ''}`
  } else if (act.type === 'clear_timetable_day') {
    const clearedDay = handlers.onClearTimetableDay?.(act.day || defaults.todayWeekday)
    return `Cleared ${clearedDay}'s timetable`
  } else if (act.type === 'add_reminder' && act.title) {
    if (addReminderToStorage(act, defaults.todayString)) {
      return `Added reminder: ${act.title}`
    }
  } else if (act.type === 'navigate' && act.page) {
    handlers.onNavigate?.(act.page)
    return `Opened ${act.page}`
  }
  return null
}

function executeFunctionCalls(functionCalls, handlers, defaults) {
  const executed = []
  for (const call of functionCalls) {
    if (!call || !call.name) continue
    const args = call.args || {}
    const label = executeActionObject({ type: call.name, ...args }, handlers, defaults)
    if (label) executed.push(label)
  }
  return executed
}

function parseAndExecuteTextActions(rawText, handlers, defaults) {
  const actionRegex = /```(?:studentai_action|json)\s*([\s\S]*?)```/gi
  const executed = []
  let cleanText = rawText

  let match
  while ((match = actionRegex.exec(rawText)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim())
      const list = Array.isArray(parsed) ? parsed : [parsed]
      let hadAction = false
      for (const act of list) {
        const label = executeActionObject(act, handlers, defaults)
        if (label) {
          executed.push(label)
          hadAction = true
        }
      }
      if (hadAction) {
        cleanText = cleanText.replace(match[0], '')
      }
    } catch {
      // ignore non-action JSON blocks
    }
  }

  return { cleanText: cleanText.trim(), executed }
}

const TOOL_DECLARATIONS = [
  {
    name: 'add_tasks',
    description: 'Add one or more daily study tasks to the user’s Daily Tasks list.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tasks: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING', description: 'Short clear task title' },
              subject: { type: 'STRING', description: 'Subject name e.g. Physics, Mathematics, General' },
              date: { type: 'STRING', description: 'Date in YYYY-MM-DD format' },
            },
            required: ['title'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a task as completed by matching part of its title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Keyword from the task title to mark complete' },
      },
      required: ['title'],
    },
  },
  {
    name: 'delete_task',
    description: 'Delete a task by matching part of its title.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Keyword from the task title to delete' },
      },
      required: ['title'],
    },
  },
  {
    name: 'add_timetable_slots',
    description: 'Add one or more study timetable slots to Study Plan (24-hour HH:MM format).',
    parameters: {
      type: 'OBJECT',
      properties: {
        slots: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              day: { type: 'STRING', description: 'Weekday: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, or Sunday' },
              subject: { type: 'STRING', description: 'Subject or activity name' },
              start: { type: 'STRING', description: 'Start time in 24-hour HH:MM format, e.g. 17:00' },
              end: { type: 'STRING', description: 'End time in 24-hour HH:MM format, e.g. 18:30' },
              color: { type: 'STRING', description: 'Optional hex color like #6366f1' },
              note: { type: 'STRING', description: 'Optional note' },
            },
            required: ['day', 'subject', 'start', 'end'],
          },
        },
      },
      required: ['slots'],
    },
  },
  {
    name: 'clear_timetable_day',
    description: 'Clear all timetable slots for a given weekday.',
    parameters: {
      type: 'OBJECT',
      properties: {
        day: { type: 'STRING', description: 'Weekday name e.g. Sunday' },
      },
      required: ['day'],
    },
  },
  {
    name: 'add_reminder',
    description: 'Add a study or exam reminder.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        date: { type: 'STRING', description: 'YYYY-MM-DD' },
        time: { type: 'STRING', description: 'HH:MM 24h' },
        category: { type: 'STRING', description: 'Exam, Assignment, Class, Revision, or Personal' },
        priority: { type: 'STRING', description: 'normal or high' },
      },
      required: ['title', 'date'],
    },
  },
  {
    name: 'navigate',
    description: 'Open a page in the StudentAI app.',
    parameters: {
      type: 'OBJECT',
      properties: {
        page: { type: 'STRING', description: 'Dashboard, Daily Tasks, Study Plan, Progress, Stopwatch, Quiz, Reminders, or Calculator' },
      },
      required: ['page'],
    },
  },
]

function tryLocalAction(prompt, handlers, defaults) {
  const q = prompt.trim()
  const lower = q.toLowerCase()

  // Pattern 1: "add task <title>" or "<title> task add kar do"
  const prefixMatch = q.match(/^(?:add\s+task|task\s+add(?:\s+kar\s*do|\s+karo)?)\s*[:-]?\s*(.+)$/i)
  const suffixMatch = q.match(/^(.+?)\s+(?:ka\s+|ke\s+)?tasks?\s+add(?:\s+kar\s*do|\s+karo)?$/i)
  const rawTaskText = (prefixMatch?.[1] || suffixMatch?.[1] || '').trim()

  if (rawTaskText && !/(timetable|schedule|reminder)/i.test(lower)) {
    const items = rawTaskText
      .split(/\s*(?:,|aur|and)\s*/i)
      .map(s => s.trim())
      .filter(Boolean)
      .map(title => ({ title, subject: 'General', date: defaults.todayString }))

    if (items.length > 0) {
      const added = handlers.onAddTasks?.(items) || 0
      if (added > 0) {
        return {
          replyText: `Done! Maine aaj ke liye **${items.map(i => i.title).join(', ')}** task add kar diya hai. ✅`,
          actionsPerformed: [`Added ${added} task${added > 1 ? 's' : ''}`],
        }
      }
    }
  }

  // Pattern 2: Complete task locally
  const compMatch = q.match(/^(?:complete\s+task|task\s+complete(?:\s+kar\s*do|\s+karo)?)\s+(.+)$/i)
  if (compMatch) {
    const keyword = compMatch[1].trim()
    const count = handlers.onCompleteTaskByTitle?.(keyword) || 0
    if (count > 0) {
      return {
        replyText: `Done! "${keyword}" wala task complete mark kar diya hai. ✅`,
        actionsPerformed: [`Completed ${count} task`],
      }
    }
  }

  return null
}

function generateLocalReply(prompt, ctx, { studyStreak }) {
  const q = prompt.trim().toLowerCase()

  if (/(pending|aaj.*task|today.*task|kya.*karna|what.*todo|to do|baki|left)/.test(q)) {
    if (ctx.todayTasks.length === 0) {
      return `Aaj (${new Date().toLocaleDateString('en-US', { weekday: 'long' })}) ke liye abhi koi task add nahi hai.\n\nAap **Daily Tasks** me jaakar "+ New Task" se aaj ke tasks add kar sakte hain!`
    }
    const pendingList = ctx.pendingToday.length
      ? ctx.pendingToday.map(t => `- **${t.title}** (${t.subject || 'General'})`).join('\n')
      : 'Sabhi tasks complete ho chuke hain! 🎉'
    const doneList = ctx.doneToday.length
      ? `\n\n**Completed (${ctx.doneToday.length}):**\n` + ctx.doneToday.map(t => `- ~~${t.title}~~ (${t.subject || 'General'})`).join('\n')
      : ''
    return `Aaj ke **${ctx.pendingToday.length} pending** aur **${ctx.doneToday.length} completed** tasks hain:\n\n**Pending:**\n${pendingList}${doneList}`
  }

  if (/(overdue|missed|pichla|purana)/.test(q)) {
    if (ctx.overdueTasks.length === 0) {
      return 'Badhiya! Aapka koi bhi overdue task pending nahi hai. ✅'
    }
    return `Aapke **${ctx.overdueTasks.length} overdue** tasks pending hain:\n\n` +
      ctx.overdueTasks.map(t => `- **${t.title}** (${t.subject || 'General'} · due ${t.date})`).join('\n')
  }

  if (/(timetable|schedule|study plan|aaj.*plan|class|slot)/.test(q)) {
    if (ctx.todayPlan.length === 0) {
      return `Aaj ke **Study Plan** me abhi koi slot set nahi hai.\n\nAap **Study Plan → Today's Plan** me jaakar 24-hour schedule bana sakte hain.`
    }
    return `Aaj ka aapka **Study Plan**:\n\n` +
      ctx.todayPlan.map(s => `- **${formatTime12(s.start)} – ${formatTime12(s.end)}**: ${s.subject}${s.note ? ` _(${s.note})_` : ''}`).join('\n')
  }

  if (/(reminder|exam|deadline|alert)/.test(q)) {
    if (ctx.activeReminders.length === 0) {
      return 'Abhi aapka koi active reminder nahi hai. **Reminders** page par jaakar exam ya assignment alert add kar sakte hain.'
    }
    return `Aapke **${ctx.activeReminders.length} active reminders**:\n\n` +
      ctx.activeReminders.map(r => `- **${r.title}** (${r.category}) — ${r.date} at ${formatTime12(r.time)}`).join('\n')
  }

  if (/(progress|streak|study time|kitna padha|stats|summary|meri jankari|about me|status)/.test(q)) {
    return `Yeh raha aapka **StudentAI Summary**:\n\n` +
      `- **Study Streak:** ${studyStreak} day(s) 🔥\n` +
      `- **Total Study Time:** ${ctx.studyHoursText} ⏱\n` +
      `- **Today's Tasks:** ${ctx.doneToday.length}/${ctx.todayTasks.length} done\n` +
      `- **Overdue Tasks:** ${ctx.overdueTasks.length}\n` +
      `- **Today's Timetable Slots:** ${ctx.todayPlan.length}\n` +
      `- **Active Reminders:** ${ctx.activeReminders.length}\n` +
      `- **Maths Quiz Best:** ${ctx.quizBest.score || 0} (Streak ${ctx.quizBest.streak || 0})`
  }

  const mathMatch = q.match(/^(?:solve|calculate|what is|kitna hota hai)?\s*([0-9+\-*/().\s^%]+)\s*\??$/)
  if (mathMatch && /[0-9]/.test(mathMatch[1]) && /[+\-*/^%]/.test(mathMatch[1])) {
    try {
      const expr = mathMatch[1].replace(/\^/g, '**')
      const result = Function(`"use strict"; return (${expr})`)()
      if (typeof result === 'number' && Number.isFinite(result)) {
        return `**Answer:** \`${mathMatch[1].trim()} = ${result}\``
      }
    } catch {
      // fall through
    }
  }

  return `Abhi AI **Smart Local Mode** me chal raha hai — isme main aapke **Tasks, Study Plan, Reminders, Streak, aur Basic Maths** ke baare me bata sakta hoon, ya *"Add task Physics ch 3"* bolkar task add kar sakta hoon.\n\nFull ChatGPT-style doubt solving & automatic timetable creation ke liye upar **⚙️ Connect AI Key** me apni Gemini ya OpenAI key daalein.`
}

async function callServerProxyAPI({ model, systemPrompt, history, userMessage }) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: model || 'gemini-3.5-flash-lite',
      systemPrompt,
      history,
      userMessage,
      tools: TOOL_DECLARATIONS,
    }),
  })
  if (res.status === 404 || res.status === 503) {
    return { unavailable: true }
  }
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error || `Server AI error (${res.status})`)
  }
  return { text: data.text || '', functionCalls: data.functionCalls || [], unavailable: false }
}

async function callGeminiAPI({ apiKey, model, systemPrompt, history, userMessage }) {
  const selectedModel = !model || model === 'gemini-2.5-flash' ? 'gemini-3.5-flash-lite' : model
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selectedModel)}:generateContent?key=${encodeURIComponent(apiKey)}`

  const contents = [
    ...history.slice(-10).map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ]

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 1500,
      },
    }),
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status})`)
  }

  const parts = data?.candidates?.[0]?.content?.parts || []
  const text = parts.filter(p => typeof p.text === 'string').map(p => p.text).join('')
  const functionCalls = parts.filter(p => p.functionCall).map(p => p.functionCall)

  if (!text && functionCalls.length === 0) {
    throw new Error('Empty response from Gemini API')
  }
  return { text, functionCalls }
}

async function callOpenAIAPI({ apiKey, model, systemPrompt, history, userMessage }) {
  const selectedModel = model || 'gpt-4o-mini'
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-10).map(msg => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: 'user', content: userMessage },
  ]

  const openAiTools = TOOL_DECLARATIONS.map(fn => ({
    type: 'function',
    function: {
      name: fn.name,
      description: fn.description,
      parameters: {
        type: 'object',
        properties: Object.fromEntries(
          Object.entries(fn.parameters.properties).map(([k, v]) => [
            k,
            { ...v, type: v.type.toLowerCase() },
          ])
        ),
        required: fn.parameters.required,
      },
    },
  }))

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: selectedModel,
      messages,
      tools: openAiTools,
      temperature: 0.6,
    }),
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data?.error?.message || `OpenAI API error (${res.status})`)
  }
  const message = data?.choices?.[0]?.message || {}
  const text = message.content || ''
  const functionCalls = (message.tool_calls || []).map(tc => {
    let args = {}
    try { args = JSON.parse(tc.function?.arguments || '{}') } catch { /* ignore */ }
    return { name: tc.function?.name, args }
  })

  if (!text && functionCalls.length === 0) {
    throw new Error('Empty response from OpenAI API')
  }
  return { text, functionCalls }
}

function renderFormattedText(text) {
  const blocks = text.split(/```([\s\S]*?)```/g)
  return blocks.map((block, blockIdx) => {
    if (blockIdx % 2 === 1) {
      const cleanCode = block.replace(/^[a-z]+\n/i, '')
      return (
        <pre className="ai-code-block" key={blockIdx}>
          <code>{cleanCode}</code>
        </pre>
      )
    }

    const lines = block.split('\n')
    return (
      <div className="ai-text-block" key={blockIdx}>
        {lines.map((line, lineIdx) => {
          if (!line.trim()) return <div className="ai-spacer" key={lineIdx} />
          const isBullet = /^[-*]\s+/.test(line.trim())
          const content = isBullet ? line.trim().replace(/^[-*]\s+/, '') : line

          const parts = content.split(/(\*\*[^*]+\*\*|`[^`]+`|~~[^~]+~~)/g).map((part, pIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={pIdx}>{part.slice(2, -2)}</strong>
            }
            if (part.startsWith('`') && part.endsWith('`')) {
              return <code className="ai-inline-code" key={pIdx}>{part.slice(1, -1)}</code>
            }
            if (part.startsWith('~~') && part.endsWith('~~')) {
              return <del key={pIdx}>{part.slice(2, -2)}</del>
            }
            return part
          })

          if (isBullet) {
            return (
              <div className="ai-bullet-line" key={lineIdx}>
                <span>•</span>
                <div>{parts}</div>
              </div>
            )
          }
          return <p key={lineIdx}>{parts}</p>
        })}
      </div>
    )
  })
}

const MessageBubble = memo(function MessageBubble({ msg, copiedId, onCopy }) {
  return (
    <div className={`ai-msg ${msg.role}`}>
      <div className="ai-msg-avatar" aria-hidden="true">
        {msg.role === 'user' ? '👤' : '✨'}
      </div>
      <div className="ai-msg-bubble">
        <div className="ai-msg-meta">
          <strong>{msg.role === 'user' ? 'You' : 'StudentAI'}</strong>
          <span>{msg.time}</span>
        </div>
        <div className="ai-msg-content">
          {msg.role === 'assistant' ? renderFormattedText(msg.content) : <p>{msg.content}</p>}
        </div>
        {Array.isArray(msg.actions) && msg.actions.length > 0 && (
          <div className="ai-action-badges">
            {msg.actions.map((act, idx) => (
              <span className="ai-action-pill" key={`${msg.id}-act-${idx}`}>✓ {act}</span>
            ))}
          </div>
        )}
        {msg.role === 'assistant' && (
          <button type="button" className="ai-copy-btn" onClick={() => onCopy(msg)}>
            {copiedId === msg.id ? '✓ Copied' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  )
})

const SUGGESTIONS = [
  'Aaj ke liye Physics aur Maths ke 2 tasks add kar do',
  'Mere liye aaj ka ek 24h study timetable bana do',
  'Aaj mera kya kya pending hai?',
  'Explain Newton’s Second Law with a simple example',
]

export default function AIAssistantPage({
  tasks,
  timetable,
  studyTotalSeconds,
  studyStreak,
  todayString,
  todayWeekday,
  onAddTasks,
  onCompleteTaskByTitle,
  onDeleteTaskByTitle,
  onAddTimetableSlots,
  onClearTimetableDay,
  onNavigate,
}) {
  const [messages, setMessages] = useState(() => loadJson(CHAT_STORAGE_KEY, []))
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [copiedId, setCopiedId] = useState(null)
  const [showSettings, setShowSettings] = useState(false)

  const [config, setConfig] = useState(() => {
    const saved = loadJson(AI_CONFIG_KEY, {
      provider: 'gemini',
      apiKey: '',
      model: 'gemini-3.5-flash-lite',
    })
    if (saved.provider === 'gemini' && (!saved.model || saved.model === 'gemini-2.5-flash')) {
      return { ...saved, model: 'gemini-3.5-flash-lite' }
    }
    return saved
  })

  const bottomRef = useRef(null)
  const textareaRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-50)))
    } catch { /* ignore */ }
  }, [messages])

  useEffect(() => {
    try {
      localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config))
    } catch { /* ignore */ }
  }, [config])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading])

  const studentContext = useMemo(
    () => buildStudentContext({ tasks, timetable, studyTotalSeconds, studyStreak, todayString, todayWeekday }),
    [tasks, timetable, studyTotalSeconds, studyStreak, todayString, todayWeekday]
  )

  const envGeminiKey = import.meta.env.VITE_GEMINI_API_KEY || ''
  const effectiveKey = (config.apiKey && config.apiKey.trim()) || envGeminiKey
  const hasCustomKey = Boolean(config.apiKey && config.apiKey.trim())
  const [serverAvailable, setServerAvailable] = useState(true)

  const handleCopy = useCallback(msg => {
    navigator.clipboard?.writeText(msg.content).then(() => {
      setCopiedId(msg.id)
      setTimeout(() => setCopiedId(null), 1500)
    }).catch(() => { /* ignore */ })
  }, [])

  async function sendMessage(customText) {
    const text = (typeof customText === 'string' ? customText : input).trim()
    if (!text || loading) return

    setErrorMsg('')
    const userMsg = {
      id: nextMessageId('u'),
      role: 'user',
      content: text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    const historyBefore = messages
    setMessages(prev => [...prev, userMsg])
    if (typeof customText !== 'string') setInput('')
    setLoading(true)

    const handlers = {
      onAddTasks,
      onCompleteTaskByTitle,
      onDeleteTaskByTitle,
      onAddTimetableSlots,
      onClearTimetableDay,
      onNavigate,
    }
    const defaults = { todayString, todayWeekday }

    try {
      let replyText = ''
      let actionsPerformed = []

      const systemPrompt =
        `You are StudentAI, a helpful personal study tutor and agentic assistant inside the StudentAI app.\n` +
        `You can BOTH answer doubts clearly AND directly perform app actions using the provided tools (add_tasks, complete_task, delete_task, add_timetable_slots, clear_timetable_day, add_reminder, navigate).\n` +
        `Whenever the user asks to add/complete/delete a task, make/update a timetable, set a reminder, or open a page, ALWAYS call the corresponding tool immediately.\n` +
        `Respond in the same language style the student uses (English or Hinglish).\n` +
        `Today's date is ${todayString} (${todayWeekday}).\n\n` +
        `STUDENT'S LIVE APP DATA:\n` +
        studentContext.summaryText

      let result = null

      if (effectiveKey) {
        result = config.provider === 'openai' && hasCustomKey
          ? await callOpenAIAPI({
            apiKey: effectiveKey,
            model: config.model || 'gpt-4o-mini',
            systemPrompt,
            history: historyBefore,
            userMessage: text,
          })
          : await callGeminiAPI({
            apiKey: effectiveKey,
            model: config.model || 'gemini-3.5-flash-lite',
            systemPrompt,
            history: historyBefore,
            userMessage: text,
          })
      } else if (serverAvailable) {
        const proxyRes = await callServerProxyAPI({
          model: config.model || 'gemini-3.5-flash-lite',
          systemPrompt,
          history: historyBefore,
          userMessage: text,
        })
        if (proxyRes.unavailable) {
          setServerAvailable(false)
        } else {
          result = proxyRes
        }
      }

      if (result) {
        const toolActions = executeFunctionCalls(result.functionCalls, handlers, defaults)
        const parsedText = parseAndExecuteTextActions(result.text, handlers, defaults)

        actionsPerformed = [...toolActions, ...parsedText.executed]
        replyText = parsedText.cleanText || (
          actionsPerformed.length
            ? `Done! Maine aapke app me update kar diya hai:\n${actionsPerformed.map(a => `- ${a}`).join('\n')}`
            : 'Done!'
        )
      } else {
        await new Promise(resolve => setTimeout(resolve, 180))
        const localAct = tryLocalAction(text, handlers, defaults)
        if (localAct) {
          replyText = localAct.replyText
          actionsPerformed = localAct.actionsPerformed
        } else {
          replyText = generateLocalReply(text, studentContext, { studyStreak })
        }
      }

      const aiMsg = {
        id: nextMessageId('a'),
        role: 'assistant',
        content: replyText,
        actions: actionsPerformed,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setMessages(prev => [...prev, aiMsg])
    } catch (err) {
      setErrorMsg(err?.message || 'Could not reach AI service. Please check your API key.')
    } finally {
      setLoading(false)
      setTimeout(() => textareaRef.current?.focus(), 30)
    }
  }

  return (
    <section className="ai-chat-page">
      <div className="glass-card ai-chat-shell">
        <header className="ai-chat-topbar">
          <div className="ai-chat-identity">
            <span className="ai-chat-avatar" aria-hidden="true">✨</span>
            <div>
              <strong>StudentAI Assistant</strong>
              <small className={effectiveKey || serverAvailable ? 'connected' : ''}>
                <i /> {hasCustomKey ? `${config.provider === 'openai' ? 'OpenAI' : 'Gemini'} Connected · Live Context` : (envGeminiKey || serverAvailable) ? 'StudentAI Cloud · Live Context' : 'Smart Local Mode · Live Context'}
              </small>
            </div>
          </div>

          <div className="ai-chat-actions">
            <button
              type="button"
              className={`nt-quick-chip${hasCustomKey ? ' active' : ''}`}
              onClick={() => setShowSettings(v => !v)}
              title="Optional: Use your own API key"
            >
              ⚙️ {hasCustomKey ? 'Custom Key' : 'Settings'}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="nt-clear-btn"
                onClick={() => { setMessages([]); setErrorMsg('') }}
              >
                Clear Chat
              </button>
            )}
          </div>
        </header>

        {showSettings && (
          <div className="ai-settings-panel">
            <div className="ai-settings-head">
              <strong>Connect Full ChatGPT / Gemini AI</strong>
              <button type="button" onClick={() => setShowSettings(false)} aria-label="Close settings">✕</button>
            </div>
            <p className="ai-settings-note">
              Apni API key yahan save karein (key sirf aapke browser me locally store hoti hai). Free Gemini key Google AI Studio se mil jati hai.
            </p>
            <div className="ai-settings-grid">
              <label>
                <span>Provider</span>
                <select
                  className="new-task-input"
                  value={config.provider}
                  onChange={e => {
                    const nextProvider = e.target.value
                    setConfig(prev => ({
                      ...prev,
                      provider: nextProvider,
                      model: nextProvider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite',
                    }))
                  }}
                >
                  <option value="gemini">Google Gemini (Recommended)</option>
                  <option value="openai">OpenAI (ChatGPT)</option>
                </select>
              </label>

              <label>
                <span>Model</span>
                <input
                  type="text"
                  className="new-task-input"
                  value={config.model}
                  onChange={e => setConfig(prev => ({ ...prev, model: e.target.value }))}
                  placeholder={config.provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite'}
                />
              </label>

              <label className="ai-key-field">
                <span>API Key</span>
                <input
                  type="password"
                  className="new-task-input"
                  value={config.apiKey}
                  onChange={e => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                  placeholder={config.provider === 'openai' ? 'sk-...' : 'AIza...'}
                />
              </label>
            </div>
            <div className="ai-settings-foot">
              <span className="ai-context-pill">
                ✓ Synced: {tasks.length} tasks · {timetable.length} timetable slots · {studentContext.activeReminders.length} reminders
              </span>
              <button type="button" className="dash-add-btn" onClick={() => setShowSettings(false)}>
                Done
              </button>
            </div>
          </div>
        )}

        <div className="ai-messages-area">
          {messages.length === 0 ? (
            <div className="ai-welcome">
              <div className="ai-orb ai-welcome-orb" aria-hidden="true">✨</div>
              <h2>Ask me any doubt or tell me what to update</h2>
              <p>
                Mere paas aapke sabhi <strong>Tasks, Timetable, Reminders, Study Time aur Streak</strong> ki live jankari hai — aur main khud tasks ya timetable add bhi kar sakta hoon!
              </p>
              <div className="ai-suggestions">
                {SUGGESTIONS.map(item => (
                  <button
                    key={item}
                    type="button"
                    className="ai-suggestion-chip"
                    onClick={() => sendMessage(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="ai-thread">
              {messages.map(msg => (
                <MessageBubble key={msg.id} msg={msg} copiedId={copiedId} onCopy={handleCopy} />
              ))}

              {loading && (
                <div className="ai-msg assistant">
                  <div className="ai-msg-avatar" aria-hidden="true">✨</div>
                  <div className="ai-msg-bubble ai-typing">
                    <span /><span /><span />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {errorMsg && <div className="ai-error-bar">⚠️ {errorMsg}</div>}

        <form
          className="ai-composer"
          onSubmit={e => {
            e.preventDefault()
            sendMessage()
          }}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            className="ai-composer-input"
            placeholder="Ask any doubt, or say 'Add task Physics ch 3'..."
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendMessage()
              }
            }}
          />
          <button type="submit" className="ai-send-btn" disabled={!input.trim() || loading}>
            Send ↑
          </button>
        </form>
      </div>
    </section>
  )
}
