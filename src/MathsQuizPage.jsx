import { useState, useEffect, useRef, useCallback } from 'react'

const BEST_SCORE_KEY = 'studentai_maths_quiz_best_v1'

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function generateQuestion(difficulty, operation) {
  const ops = operation === 'mixed' ? ['+', '-', '×', '÷'] : [operation]
  const op = ops[randInt(0, ops.length - 1)]

  let a
  let b
  let answer

  if (op === '+') {
    const max = difficulty === 'easy' ? 20 : difficulty === 'medium' ? 85 : 250
    a = randInt(2, max)
    b = randInt(2, max)
    answer = a + b
  } else if (op === '-') {
    const max = difficulty === 'easy' ? 25 : difficulty === 'medium' ? 99 : 250
    a = randInt(5, max)
    b = randInt(1, a)
    answer = a - b
  } else if (op === '×') {
    if (difficulty === 'easy') {
      a = randInt(2, 10)
      b = randInt(2, 10)
    } else if (difficulty === 'medium') {
      a = randInt(3, 18)
      b = randInt(3, 12)
    } else {
      a = randInt(11, 29)
      b = randInt(6, 19)
    }
    answer = a * b
  } else {
    // Division with clean integer answers
    const divisorMax = difficulty === 'easy' ? 9 : difficulty === 'medium' ? 12 : 18
    const quotientMax = difficulty === 'easy' ? 10 : difficulty === 'medium' ? 15 : 25
    b = randInt(2, divisorMax)
    answer = randInt(2, quotientMax)
    a = b * answer
  }

  return { text: `${a} ${op} ${b}`, answer }
}

export default function MathsQuizPage({ onBack }) {
  const [difficulty, setDifficulty] = useState('medium')
  const [operation, setOperation] = useState('mixed')
  const [mode, setMode] = useState('sprint') // 'sprint' (60s) | 'ten' (10 questions)
  const [phase, setPhase] = useState('setup') // 'setup' | 'playing' | 'result'

  const [question, setQuestion] = useState(() => generateQuestion('medium', 'mixed'))
  const [inputValue, setInputValue] = useState('')
  const [score, setScore] = useState(0)
  const [answeredCount, setAnsweredCount] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreakRun, setBestStreakRun] = useState(0)
  const [timeLeft, setTimeLeft] = useState(60)
  const [elapsed, setElapsed] = useState(0)
  const [feedback, setFeedback] = useState(null) // { ok: boolean, text: string }
  const [history, setHistory] = useState([])
  const [bestRecord, setBestRecord] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BEST_SCORE_KEY) || '{}')
      return { score: saved.score || 0, streak: saved.streak || 0 }
    } catch {
      return { score: 0, streak: 0 }
    }
  })

  const inputRef = useRef(null)

  const finishGame = useCallback((finalScore, finalBestStreak) => {
    setPhase('result')
    setBestRecord(prev => {
      const next = {
        score: Math.max(prev.score, finalScore),
        streak: Math.max(prev.streak, finalBestStreak),
      }
      try { localStorage.setItem(BEST_SCORE_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }, [])

  useEffect(() => {
    if (phase !== 'playing') return undefined
    const timer = window.setInterval(() => {
      if (mode === 'sprint') {
        setTimeLeft(prev => {
          if (prev <= 1) {
            finishGame(score, bestStreakRun)
            return 0
          }
          return prev - 1
        })
      } else {
        setElapsed(prev => prev + 1)
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase, mode, score, bestStreakRun, finishGame])

  function startGame() {
    setScore(0)
    setAnsweredCount(0)
    setStreak(0)
    setBestStreakRun(0)
    setTimeLeft(60)
    setElapsed(0)
    setInputValue('')
    setFeedback(null)
    setHistory([])
    setQuestion(generateQuestion(difficulty, operation))
    setPhase('playing')
    setTimeout(() => inputRef.current?.focus(), 40)
  }

  function submitAnswer(e) {
    if (e) e.preventDefault()
    if (phase !== 'playing' || inputValue.trim() === '') return

    const numeric = Number(inputValue.trim())
    const isCorrect = Number.isFinite(numeric) && numeric === question.answer

    if (!isCorrect) {
      setStreak(0)
      setFeedback({
        ok: false,
        text: 'Wrong! Try again',
      })
      setInputValue('')
      setHistory(prev => {
        const last = prev[prev.length - 1]
        if (last && !last.isCorrect && last.text === question.text) return prev
        return [
          ...prev,
          {
            text: question.text,
            correctAnswer: question.answer,
            userAnswer: inputValue.trim(),
            isCorrect: false,
          },
        ]
      })
      setTimeout(() => inputRef.current?.focus(), 20)
      return
    }

    const nextScore = score + 1
    const nextStreak = streak + 1
    const nextBestStreak = Math.max(bestStreakRun, nextStreak)
    const nextCount = answeredCount + 1

    setScore(nextScore)
    setStreak(nextStreak)
    setBestStreakRun(nextBestStreak)
    setAnsweredCount(nextCount)
    setHistory(prev => [
      ...prev,
      {
        text: question.text,
        correctAnswer: question.answer,
        userAnswer: inputValue.trim(),
        isCorrect: true,
      },
    ])
    setFeedback({
      ok: true,
      text: 'Correct!',
    })
    setInputValue('')

    if (mode === 'ten' && nextCount >= 10) {
      finishGame(nextScore, nextBestStreak)
      return
    }

    setQuestion(generateQuestion(difficulty, operation))
    setTimeout(() => inputRef.current?.focus(), 20)
  }

  function appendDigit(digit) {
    setInputValue(prev => (prev.length >= 7 ? prev : prev + digit))
    inputRef.current?.focus()
  }

  function backspace() {
    setInputValue(prev => prev.slice(0, -1))
    inputRef.current?.focus()
  }

  const accuracy = answeredCount ? Math.round((score / answeredCount) * 100) : 0
  const mistakes = history.filter(item => !item.isCorrect)

  return (
    <section className="mq-page">
      <div className="nt-topbar">
        <button type="button" className="nt-back-btn" onClick={onBack}>
          ← Back to Dashboard
        </button>
        <div className="mq-best-pills">
          <span className="nt-summary-pill">🏆 Best Score: {bestRecord.score}</span>
          <span className="nt-summary-pill">🔥 Best Streak: {bestRecord.streak}</span>
        </div>
      </div>

      {phase === 'setup' && (
        <div className="glass-card mq-setup-card">
          <div className="mq-setup-head">
            <span className="mq-badge">MENTAL MATHS</span>
            <h2>Speed Calculation Quiz</h2>
            <p>Practice fast mental calculations to boost your speed and accuracy.</p>
          </div>

          <div className="mq-option-group">
            <label>Game Mode</label>
            <div className="mq-chip-row">
              <button type="button" className={`nt-quick-chip${mode === 'sprint' ? ' active' : ''}`} onClick={() => setMode('sprint')}>
                ⏱ 60s Sprint
              </button>
              <button type="button" className={`nt-quick-chip${mode === 'ten' ? ' active' : ''}`} onClick={() => setMode('ten')}>
                🎯 10 Questions
              </button>
            </div>
          </div>

          <div className="mq-option-group">
            <label>Difficulty</label>
            <div className="mq-chip-row">
              <button type="button" className={`nt-quick-chip${difficulty === 'easy' ? ' active' : ''}`} onClick={() => setDifficulty('easy')}>Easy</button>
              <button type="button" className={`nt-quick-chip${difficulty === 'medium' ? ' active' : ''}`} onClick={() => setDifficulty('medium')}>Medium</button>
              <button type="button" className={`nt-quick-chip${difficulty === 'hard' ? ' active' : ''}`} onClick={() => setDifficulty('hard')}>Hard</button>
            </div>
          </div>

          <div className="mq-option-group">
            <label>Operation</label>
            <div className="mq-chip-row">
              {[
                { id: 'mixed', label: 'Mixed' },
                { id: '+', label: 'Addition (+)' },
                { id: '-', label: 'Subtraction (−)' },
                { id: '×', label: 'Multiply (×)' },
                { id: '÷', label: 'Divide (÷)' },
              ].map(op => (
                <button
                  key={op.id}
                  type="button"
                  className={`nt-quick-chip${operation === op.id ? ' active' : ''}`}
                  onClick={() => setOperation(op.id)}
                >
                  {op.label}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="hero-btn primary mq-start-btn" onClick={startGame}>
            Start Quiz →
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="glass-card mq-play-card">
          <div className="mq-hud">
            <div className="mq-hud-stat">
              <small>{mode === 'sprint' ? 'Time Left' : 'Elapsed'}</small>
              <strong>{mode === 'sprint' ? `${timeLeft}s` : `${elapsed}s`}</strong>
            </div>
            <div className="mq-hud-stat">
              <small>Score</small>
              <strong>{score}{mode === 'ten' ? '/10' : ''}</strong>
            </div>
            <div className="mq-hud-stat">
              <small>Streak</small>
              <strong>🔥 {streak}</strong>
            </div>
            <div className="mq-hud-stat">
              <small>{mode === 'ten' ? 'Question' : 'Answered'}</small>
              <strong>{mode === 'ten' ? `${answeredCount + 1}/10` : answeredCount}</strong>
            </div>
          </div>

          <div className="mq-question-box">
            <span className="mq-question-expr">{question.text} = ?</span>
            {feedback && (
              <span className={`mq-feedback ${feedback.ok ? 'ok' : 'bad'}`}>
                {feedback.text}
              </span>
            )}
          </div>

          <form className="mq-answer-form" onSubmit={submitAnswer}>
            <input
              ref={inputRef}
              type="text"
              inputMode="numeric"
              className="mq-answer-input"
              value={inputValue}
              onChange={e => setInputValue(e.target.value.replace(/[^0-9-]/g, ''))}
              placeholder="Type answer..."
              autoFocus
            />
            <button type="submit" className="hero-btn primary mq-submit-btn">
              Check
            </button>
          </form>

          <div className="mq-numpad" aria-label="Number pad">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0'].map(key => (
              <button key={key} type="button" className="mq-pad-btn" onClick={() => appendDigit(key)}>
                {key}
              </button>
            ))}
            <button type="button" className="mq-pad-btn mq-pad-del" onClick={backspace} aria-label="Backspace">
              ⌫
            </button>
          </div>

          <button type="button" className="new-task-cancel mq-quit-btn" onClick={() => setPhase('setup')}>
            End Session
          </button>
        </div>
      )}

      {phase === 'result' && (
        <div className="glass-card mq-result-card">
          <div className="mq-result-head">
            <span className="mq-badge">SESSION COMPLETE</span>
            <h2>{score} Correct out of {answeredCount}</h2>
            <p>Accuracy: <strong>{accuracy}%</strong> · Best Streak: <strong>🔥 {bestStreakRun}</strong></p>
          </div>

          {mistakes.length > 0 && (
            <div className="mq-mistakes">
              <h3>Review Mistakes ({mistakes.length})</h3>
              <ul>
                {mistakes.map((item, idx) => (
                  <li key={`${idx}-${item.text}`}>
                    <span>{item.text}</span>
                    <small>Your answer: <del>{item.userAnswer}</del> · Correct: <b>{item.correctAnswer}</b></small>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mq-result-actions">
            <button type="button" className="hero-btn primary" onClick={startGame}>Play Again</button>
            <button type="button" className="new-task-cancel" onClick={() => setPhase('setup')}>Change Settings</button>
          </div>
        </div>
      )}
    </section>
  )
}
