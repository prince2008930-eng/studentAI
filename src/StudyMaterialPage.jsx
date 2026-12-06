import { useState, useEffect, useRef, useMemo } from 'react'

const DB_NAME = 'studentai_materials_db'
const STORE_NAME = 'materials'
const DB_VERSION = 1

const SUBJECT_PRESETS = ['General', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer Science']

function openMaterialsDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function getAllMaterials() {
  const db = await openMaterialsDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const store = tx.objectStore(STORE_NAME)
    const req = store.getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
}

async function saveMaterialRecord(record) {
  const db = await openMaterialsDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req = store.put(record)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function deleteMaterialRecord(id) {
  const db = await openMaterialsDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const store = tx.objectStore(STORE_NAME)
    const req = store.delete(id)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatUploadDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export default function StudyMaterialPage({ onBack }) {
  const [materials, setMaterials] = useState([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState('all')
  const [subjectFilter, setSubjectFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [uploadSubject, setUploadSubject] = useState('General')
  const [isDragging, setIsDragging] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [previewItem, setPreviewItem] = useState(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    let active = true
    getAllMaterials()
      .then(items => {
        if (!active) return
        const sorted = [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        setMaterials(sorted)
        setLoading(false)
      })
      .catch(err => {
        console.error('Failed to load study materials:', err)
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const objectUrls = useMemo(() => {
    const nextUrls = {}
    materials.forEach(item => {
      if (item.blob instanceof Blob) {
        nextUrls[item.id] = URL.createObjectURL(item.blob)
      }
    })
    return nextUrls
  }, [materials])

  useEffect(() => {
    return () => {
      Object.values(objectUrls).forEach(url => URL.revokeObjectURL(url))
    }
  }, [objectUrls])

  useEffect(() => {
    if (!previewItem) return undefined
    const onKeyDown = e => {
      if (e.key === 'Escape') setPreviewItem(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [previewItem])

  async function handleFiles(fileList) {
    setUploadError('')
    const files = Array.from(fileList || [])
    if (files.length === 0) return

    const validRecords = []
    let skipped = 0

    for (const file of files) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      const isImage = file.type.startsWith('image/')
      if (!isPdf && !isImage) {
        skipped += 1
        continue
      }

      const record = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        name: file.name,
        kind: isPdf ? 'pdf' : 'image',
        mimeType: file.type || (isPdf ? 'application/pdf' : 'image/png'),
        size: file.size,
        subject: uploadSubject.trim() || 'General',
        createdAt: new Date().toISOString(),
        blob: file,
      }
      await saveMaterialRecord(record)
      validRecords.push(record)
    }

    if (skipped > 0) {
      setUploadError('Only PDF and image files (PNG, JPG, WEBP, etc.) are supported.')
    }

    if (validRecords.length > 0) {
      setMaterials(prev => [...validRecords, ...prev])
    }
  }

  async function handleDelete(item) {
    try {
      await deleteMaterialRecord(item.id)
      setMaterials(prev => prev.filter(m => m.id !== item.id))
      if (previewItem?.id === item.id) setPreviewItem(null)
    } catch (err) {
      console.error('Failed to delete material:', err)
    }
  }

  function handleDownload(item) {
    const url = objectUrls[item.id]
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = item.name
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const subjects = useMemo(() => {
    const unique = new Set(materials.map(m => m.subject || 'General'))
    return ['All', ...Array.from(unique)]
  }, [materials])

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return materials.filter(item => {
      if (typeFilter !== 'all' && item.kind !== typeFilter) return false
      if (subjectFilter !== 'All' && (item.subject || 'General') !== subjectFilter) return false
      if (q && !item.name.toLowerCase().includes(q) && !(item.subject || '').toLowerCase().includes(q)) return false
      return true
    })
  }, [materials, typeFilter, subjectFilter, searchQuery])

  const pdfCount = materials.filter(m => m.kind === 'pdf').length
  const photoCount = materials.filter(m => m.kind === 'image').length
  const totalBytes = materials.reduce((sum, m) => sum + (m.size || 0), 0)

  return (
    <section className="sm-page">
      <div className="nt-topbar">
        <button type="button" className="nt-back-btn" onClick={onBack}>
          ← Back to Dashboard
        </button>
        <button
          type="button"
          className="sw-focus-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          + Upload PDF / Photo
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/*"
          multiple
          hidden
          onChange={e => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      <div className="dt-stats">
        <div className="dt-stat dt-stat-purple">
          <span className="dt-stat-icon dash-icon-purple">📚</span>
          <div className="dt-stat-copy">
            <small>Total files</small>
            <strong>{materials.length}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-pink">
          <span className="dt-stat-icon dash-icon-pink">📄</span>
          <div className="dt-stat-copy">
            <small>PDFs</small>
            <strong>{pdfCount}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-green">
          <span className="dt-stat-icon dash-icon-green">🖼️</span>
          <div className="dt-stat-copy">
            <small>Photos</small>
            <strong>{photoCount}</strong>
          </div>
        </div>
        <div className="dt-stat dt-stat-orange">
          <span className="dt-stat-icon dash-icon-orange">💾</span>
          <div className="dt-stat-copy">
            <small>Saved locally</small>
            <strong>{formatFileSize(totalBytes)}</strong>
          </div>
        </div>
      </div>

      <div
        className={`glass-card sm-upload-zone${isDragging ? ' dragging' : ''}`}
        onDragOver={e => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={e => {
          e.preventDefault()
          setIsDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
      >
        <div className="sm-upload-left">
          <div className="sm-upload-icon" aria-hidden="true">📂</div>
          <div>
            <h3>Upload Study Material</h3>
            <p>Drag & drop your PDFs or photos here, or pick files from your device.</p>
          </div>
        </div>
        <div className="sm-upload-controls">
          <label className="sm-subject-select">
            <span>Subject tag</span>
            <select value={uploadSubject} onChange={e => setUploadSubject(e.target.value)}>
              {SUBJECT_PRESETS.map(sub => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="hero-btn primary sm-browse-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            Choose Files
          </button>
        </div>
      </div>

      {uploadError && <p className="sm-error">{uploadError}</p>}

      <div className="glass-card sm-library-card">
        <div className="sm-toolbar">
          <div className="dt-tabs sm-type-tabs">
            <button type="button" className={typeFilter === 'all' ? 'active' : ''} onClick={() => setTypeFilter('all')}>
              All ({materials.length})
            </button>
            <button type="button" className={typeFilter === 'pdf' ? 'active' : ''} onClick={() => setTypeFilter('pdf')}>
              PDFs ({pdfCount})
            </button>
            <button type="button" className={typeFilter === 'image' ? 'active' : ''} onClick={() => setTypeFilter('image')}>
              Photos ({photoCount})
            </button>
          </div>

          <input
            type="search"
            className="sm-search"
            placeholder="Search by file name or subject..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {subjects.length > 1 && (
          <div className="nt-subject-chips sm-subject-chips">
            {subjects.map(sub => (
              <button
                key={sub}
                type="button"
                className={`nt-subject-chip${subjectFilter === sub ? ' active' : ''}`}
                onClick={() => setSubjectFilter(sub)}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="dt-empty"><span>⏳</span><p>Loading your study materials...</p></div>
        ) : filteredMaterials.length === 0 ? (
          <div className="dt-empty">
            <span>📁</span>
            <p>{materials.length === 0 ? 'No study material uploaded yet. Add your first PDF or photo above!' : 'No files match your filter.'}</p>
          </div>
        ) : (
          <div className="sm-grid">
            {filteredMaterials.map(item => {
              const url = objectUrls[item.id]
              return (
                <article className="sm-item-card" key={item.id}>
                  <button
                    type="button"
                    className="sm-item-thumb"
                    onClick={() => setPreviewItem(item)}
                    title={`Preview ${item.name}`}
                  >
                    {item.kind === 'image' && url ? (
                      <img src={url} alt={item.name} loading="lazy" />
                    ) : (
                      <div className="sm-pdf-cover">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                          <path d="M9 15h6M9 11h3" />
                        </svg>
                        <span>PDF</span>
                      </div>
                    )}
                    <span className={`sm-kind-pill ${item.kind}`}>
                      {item.kind === 'pdf' ? 'PDF' : 'PHOTO'}
                    </span>
                  </button>

                  <div className="sm-item-body">
                    <h4 title={item.name}>{item.name}</h4>
                    <div className="sm-item-meta">
                      <span className="dash-task-subject">{item.subject || 'General'}</span>
                      <small>{formatFileSize(item.size)} · {formatUploadDate(item.createdAt)}</small>
                    </div>
                  </div>

                  <div className="sm-item-actions">
                    <button type="button" className="sm-act-btn primary" onClick={() => setPreviewItem(item)}>
                      View
                    </button>
                    <button type="button" className="sm-act-btn" onClick={() => handleDownload(item)}>
                      Download
                    </button>
                    <button
                      type="button"
                      className="sm-act-btn danger"
                      onClick={() => handleDelete(item)}
                      aria-label={`Delete ${item.name}`}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {previewItem && (
        <div className="sm-modal-backdrop" onClick={() => setPreviewItem(null)} role="dialog" aria-modal="true" aria-label={previewItem.name}>
          <div className="sm-modal" onClick={e => e.stopPropagation()}>
            <div className="sm-modal-head">
              <div className="sm-modal-title">
                <span className={`sm-kind-pill ${previewItem.kind}`}>{previewItem.kind === 'pdf' ? 'PDF' : 'PHOTO'}</span>
                <strong>{previewItem.name}</strong>
              </div>
              <div className="sm-modal-actions">
                <button type="button" className="sm-act-btn" onClick={() => handleDownload(previewItem)}>
                  Download
                </button>
                {previewItem.kind === 'pdf' && objectUrls[previewItem.id] && (
                  <a
                    className="sm-act-btn"
                    href={objectUrls[previewItem.id]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Tab ↗
                  </a>
                )}
                <button type="button" className="sm-modal-close" onClick={() => setPreviewItem(null)} aria-label="Close preview">
                  ✕
                </button>
              </div>
            </div>

            <div className="sm-modal-body">
              {previewItem.kind === 'image' ? (
                <img src={objectUrls[previewItem.id]} alt={previewItem.name} className="sm-preview-img" />
              ) : (
                <iframe
                  src={objectUrls[previewItem.id]}
                  title={previewItem.name}
                  className="sm-preview-pdf"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
