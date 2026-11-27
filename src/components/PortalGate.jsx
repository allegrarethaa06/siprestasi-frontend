import StudentTopbar from './student/StudentTopbar'
import TransitionLoader from './common/TransitionLoader'
import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api } from '../api'
import { mapPortal, PortalContext } from '../data/portal'

export default function PortalGate() {
  const location = useLocation()
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setError(null)
    api('portal', { signal: controller.signal })
      .then(response => {
        setResult({ key: location.key, data: mapPortal(response.data) })
        setError(null)
      })
      .catch(reason => {
        if (reason.name !== 'AbortError') setError({ key: location.key, reason })
      })
    return () => controller.abort()
  }, [location.key, attempt])

  const activeError = error?.key === location.key ? error.reason : null
  if (activeError?.status === 401) return <Navigate to="/login" replace />

  const isSyncedForCurrentRoute = result && result.key === location.key
  if (activeError && !isSyncedForCurrentRoute) {
    return (
      <main className="dashboard-container" style={{ padding: '3rem 1.5rem', textAlign: 'center', fontFamily: "'Titillium Web', sans-serif" }}>
        <p role="alert" style={{ color: '#b91c1c', marginBottom: '12px', fontWeight: 600 }}>
          Gagal memuat data terbaru: {activeError.message}
        </p>
        <button
          type="button"
          onClick={() => { setError(null); setAttempt(n => n + 1) }}
          style={{
            padding: '10px 20px',
            borderRadius: '10px',
            border: 'none',
            background: '#7C0E44',
            color: '#fff',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          Coba lagi
        </button>
      </main>
    )
  }

  // Jangan tampilkan data lama saat berpindah halaman sebelum data terbaru selesai dimuat
  if (!isSyncedForCurrentRoute) {
    return <TransitionLoader message="Memuat data terbaru..." />
  }

  const data = result.data
  if (
    (location.pathname.includes('finalis') || location.pathname.startsWith('/pradita-value')) &&
    !['top3', 'pending_reviewed', 'ranked'].includes(data.submission?.status)
  ) {
    return <Navigate to="/dashboard/ranking" replace />
  }

  return (
    <PortalContext.Provider value={data}>
      <StudentTopbar student={data.student} />
      <Outlet />
    </PortalContext.Provider>
  )
}
