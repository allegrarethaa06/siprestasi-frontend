import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  FileText,
  Filter,
  GraduationCap,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Users,
} from 'lucide-react'

import AdminShell from '../../components/admin/AdminShell'
import {
  closeSelectionPeriod,
  fetchActiveQuestionnaire,
  fetchAdminSubmissions,
  fetchCurrentPeriod,
  fetchSuperadminLogs,
  fetchUsers,
  openSelectionPeriod,
  savePeriodSchedule,
} from '../../data/superadmin'

function SuperadminDashboard() {
  const navigate = useNavigate()

  const [userSummary, setUserSummary] = useState({
    total: 0,
    students: 0,
    staff: 0,
  })
  const [contentCount, setContentCount] = useState(0)
  const [logActivities, setLogActivities] = useState([])
  const [serverStats, setServerStats] = useState(null)
  const [serverSubmissions, setServerSubmissions] = useState([])
  const [serverPeriod, setServerPeriod] = useState(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('Semua')

  // Period modal state: null | 'close' | 'open' | 'schedule' | 'result'
  const [periodModal, setPeriodModal] = useState(null)
  const [periodSubmitting, setPeriodSubmitting] = useState(false)
  const [periodFeedback, setPeriodFeedback] = useState(null)
  const [closeResult, setCloseResult] = useState(null)
  const [scheduleForm, setScheduleForm] = useState({
    tahun_ajaran: '2025/2026',
    tanggal_mulai: '',
    tanggal_selesai: '',
  })

  const loadDashboardData = useCallback(() => {
    Promise.allSettled([
      fetchUsers({ per_page: 100 }),
      fetchSuperadminLogs(),
      fetchAdminSubmissions(),
      fetchCurrentPeriod(),
      fetchActiveQuestionnaire(),
    ]).then(([usersRes, logsRes, subsRes, periodRes, questRes]) => {
      if (usersRes.status === 'fulfilled' && usersRes.value?.data) {
        const list = usersRes.value.data
        const total = usersRes.value.meta?.total ?? list.length
        const students = list.filter((u) => u.role === 'mahasiswa').length
        const staff = list.filter((u) =>
          ['admin', 'superadmin', 'dosen'].includes(u.role)
        ).length
        setUserSummary({ total, students, staff })
      }

      if (logsRes.status === 'fulfilled' && Array.isArray(logsRes.value?.data)) {
        const mappedLogs = logsRes.value.data.slice(0, 8).map((log, idx) => {
          const timestamp = log.created_at ? new Date(log.created_at) : null
          const timeStr =
            timestamp && !Number.isNaN(timestamp.getTime())
              ? timestamp.toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Baru saja'
          return {
            id: log.log_id || `${idx}-${log.created_at || ''}`,
            title: log.action || 'Aktivitas sistem',
            description:
              log.notes ||
              (log.sub_id ? `Aksi pada pengajuan #${log.sub_id}` : 'Aksi sistem'),
            time: timeStr,
          }
        })
        setLogActivities(mappedLogs)
      }

      if (subsRes.status === 'fulfilled' && subsRes.value?.data) {
        setServerSubmissions(subsRes.value.data)
        if (subsRes.value.stats) setServerStats(subsRes.value.stats)
      }

      const periodObj =
        (periodRes.status === 'fulfilled' && periodRes.value?.data) ||
        (subsRes.status === 'fulfilled' && subsRes.value?.periode) ||
        null

      if (periodObj) {
        setServerPeriod(periodObj)
        setScheduleForm({
          tahun_ajaran: periodObj.tahun_ajaran || '2025/2026',
          tanggal_mulai: periodObj.tanggal_mulai || '',
          tanggal_selesai: periodObj.tanggal_selesai || '',
        })
      }

      let activeItems = 0
      if (periodObj) activeItems += 1
      if (questRes.status === 'fulfilled' && questRes.value?.data?.questionnaire) {
        activeItems += 1
      }
      setContentCount(activeItems)
    })
  }, [])

  useEffect(() => {
    loadDashboardData()
    const onRefresh = () => loadDashboardData()
    window.addEventListener('siprestasi:refresh-portal', onRefresh)
    return () => window.removeEventListener('siprestasi:refresh-portal', onRefresh)
  }, [loadDashboardData])

  const isPeriodClosed = Boolean(
    serverPeriod?.is_closed === true ||
      serverPeriod?.is_closed === 1 ||
      serverPeriod?.is_closed === '1' ||
      serverPeriod?.is_closed === 't'
  )

  const formatShortDate = (dateStr) => {
    if (!dateStr) return '-'
    const d = new Date(dateStr)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const handleClosePeriod = async () => {
    setPeriodSubmitting(true)
    setPeriodFeedback(null)
    try {
      const res = await closeSelectionPeriod()
      const updated = res?.data?.periode || { ...serverPeriod, is_closed: true }
      setServerPeriod(updated)
      setCloseResult({
        message:
          res?.message ||
          'Periode Tahap 1 resmi ditutup & Pradita Value (Tahap 2) telah dibuka.',
        finalists: res?.data?.finalists || [],
        emailsSent: res?.data?.emails_sent ?? 0,
      })
      setPeriodModal('result')
      loadDashboardData()
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        text: err?.message || 'Gagal menutup periode Tahap 1.',
      })
      setPeriodModal(null)
    } finally {
      setPeriodSubmitting(false)
    }
  }

  const handleOpenPeriod = async () => {
    setPeriodSubmitting(true)
    setPeriodFeedback(null)
    try {
      const res = await openSelectionPeriod()
      const updated = res?.data || { ...serverPeriod, is_closed: false }
      setServerPeriod(updated)
      setPeriodFeedback({
        type: 'success',
        text: 'Periode Tahap 1 berhasil dibuka kembali & Pradita Value dikunci.',
      })
      setPeriodModal(null)
      loadDashboardData()
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        text: err?.message || 'Gagal membuka periode Tahap 1.',
      })
      setPeriodModal(null)
    } finally {
      setPeriodSubmitting(false)
    }
  }

  const handleSaveSchedule = async (e) => {
    e.preventDefault()
    setPeriodSubmitting(true)
    setPeriodFeedback(null)
    try {
      const res = await savePeriodSchedule(scheduleForm)
      const updated = res?.data || { ...serverPeriod, ...scheduleForm }
      setServerPeriod(updated)
      setPeriodFeedback({
        type: 'success',
        text: 'Jadwal periode seleksi berhasil diperbarui.',
      })
      setPeriodModal(null)
      loadDashboardData()
    } catch (err) {
      setPeriodFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan jadwal periode.',
      })
    } finally {
      setPeriodSubmitting(false)
    }
  }

  const totalCount = serverStats?.total ?? 0
  const reviewCount = serverStats?.perlu_ditinjau ?? 0
  const approvedCount = serverStats?.disetujui ?? 0

  const statCards = [
    {
      title: 'Total Pengguna',
      value: userSummary.total,
      badge: `TA ${serverPeriod?.tahun_ajaran || '2025/2026'}`,
      badgeType: 'neutral',
      footer: 'Seluruh akun aktif di SIPRESTASI',
      to: '/superadmin/kelola-pengguna',
      Icon: Users,
    },
    {
      title: 'Data Mahasiswa',
      value: userSummary.students,
      badge: 'Terdaftar',
      badgeType: 'green',
      footer: 'Kelola mahasiswa & verifikasi KRS',
      to: '/superadmin/kelola-mahasiswa',
      Icon: GraduationCap,
    },
    {
      title: 'Admin & Dosen',
      value: userSummary.staff,
      badge: 'Hak Akses',
      badgeType: 'rose',
      footer: 'Administrator, Superadmin & Dosen',
      to: '/superadmin/kelola-pengguna',
      Icon: ShieldCheck,
    },
    {
      title: 'Pengajuan Seleksi',
      value: totalCount,
      badge: reviewCount > 0 ? `${reviewCount} Ditinjau` : 'Selesai',
      badgeType: reviewCount > 0 ? 'amber' : 'green',
      footer: `${approvedCount} disetujui Tahap 1`,
      to: '/superadmin/daftar-mapres',
      Icon: FileCheck2,
    },
  ]

  const stages = [
    {
      step: 'Tahap 01',
      title: 'Verifikasi Berkas',
      desc: 'Pemeriksaan prestasi, organisasi & bahasa',
      status: isPeriodClosed ? 'Selesai' : 'Sedang Berjalan',
      state: isPeriodClosed ? 'done' : 'active',
      progress:
        totalCount > 0
          ? Math.min(100, Math.round((approvedCount / totalCount) * 100))
          : isPeriodClosed
            ? 100
            : 35,
    },
    {
      step: 'Tahap 02',
      title: 'Ranking Angkatan',
      desc: 'Penetapan Top 3 per angkatan',
      status: isPeriodClosed ? 'Top 3 Ditetapkan' : 'Menunggu Penutupan',
      state: isPeriodClosed ? 'done' : 'waiting',
      progress: isPeriodClosed ? 100 : 0,
    },
    {
      step: 'Tahap 03',
      title: 'Pradita Value',
      desc: 'Penilaian 3 rekan sejawat & 2 dosen',
      status: isPeriodClosed ? 'Sedang Dibuka' : 'Terkunci',
      state: isPeriodClosed ? 'active' : 'locked',
      progress: isPeriodClosed ? 50 : 0,
    },
    {
      step: 'Tahap 04',
      title: 'Hasil Akhir',
      desc: 'Penetapan Mahasiswa Berprestasi',
      status: serverPeriod?.is_final_published ? 'Diumumkan' : 'Belum Dimulai',
      state: serverPeriod?.is_final_published ? 'done' : 'waiting',
      progress: serverPeriod?.is_final_published ? 100 : 0,
    },
  ]

  const quickTasks = [
    {
      id: 'users',
      title: 'Kelola Pengguna & Hak Akses',
      desc: `Atur ${userSummary.total} akun Admin, Dosen, Kaprodi & Superadmin`,
      btnLabel: 'Kelola',
      Icon: ShieldCheck,
      onClick: () => navigate('/superadmin/kelola-pengguna'),
    },
    {
      id: 'students',
      title: 'Kelola Mahasiswa & Verifikasi KRS',
      desc: `${userSummary.students} mahasiswa terdaftar pada sistem`,
      btnLabel: 'Kelola',
      Icon: GraduationCap,
      onClick: () => navigate('/superadmin/kelola-mahasiswa'),
    },
    {
      id: 'content',
      title: 'Kelola Konten, Periode & Kuesioner',
      desc: `${contentCount} konfigurasi aktif (Periode & Pradita Value)`,
      btnLabel: 'Kelola',
      Icon: FileText,
      onClick: () => navigate('/superadmin/kelola-konten'),
    },
    {
      id: 'verify',
      title: `${reviewCount} Berkas Menunggu Verifikasi`,
      desc: 'Periksa dokumen pengajuan Tahap 1 mahasiswa',
      btnLabel: 'Verifikasi',
      Icon: FileCheck2,
      onClick: () =>
        navigate('/superadmin/daftar-mapres', {
          state: { statusFilter: 'Perlu Ditinjau' },
        }),
    },
  ]

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return serverSubmissions
      .filter((item) => {
        const matchQuery =
          !q ||
          item.name?.toLowerCase().includes(q) ||
          item.nim?.toLowerCase().includes(q) ||
          String(item.angkatan || '').includes(q)
        const matchStatus =
          statusFilter === 'Semua' ||
          item.status?.toLowerCase() === statusFilter.toLowerCase()
        return matchQuery && matchStatus
      })
      .slice(0, 8)
  }, [serverSubmissions, searchQuery, statusFilter])

  return (
    <AdminShell searchValue={searchQuery} onSearchChange={setSearchQuery}>
      {/* HEADER */}
      <div className="finexy-page-header">
        <div>
          <h1>Ringkasan Sistem &amp; Seleksi</h1>
          <p>
            Kelola pengguna, data mahasiswa, konten sistem, dan pantau jalannya seleksi Mapres.
          </p>
        </div>

        <div className="finexy-header-controls">
          <button
            type="button"
            className="finexy-date-pill"
            onClick={() => setPeriodModal('schedule')}
          >
            <Calendar size={15} />
            <span>
              {formatShortDate(serverPeriod?.tanggal_mulai)} –{' '}
              {formatShortDate(serverPeriod?.tanggal_selesai)}
            </span>
            <ChevronDown size={14} />
          </button>

          {isPeriodClosed ? (
            <button
              type="button"
              className="finexy-stage-btn reopen"
              onClick={() => setPeriodModal('open')}
            >
              <Unlock size={15} />
              <span>Buka Kembali Tahap 1</span>
            </button>
          ) : (
            <button
              type="button"
              className="finexy-stage-btn primary"
              onClick={() => setPeriodModal('close')}
            >
              <CheckCircle2 size={15} />
              <span>Tutup Tahap 1 &amp; Buka Pradita Value</span>
            </button>
          )}
        </div>
      </div>

      {periodFeedback && (
        <div className={`finexy-alert-banner ${periodFeedback.type}`}>
          <span>{periodFeedback.text}</span>
          <button type="button" onClick={() => setPeriodFeedback(null)}>
            ✕
          </button>
        </div>
      )}

      {/* BARIS 1: 4 STAT CARDS */}
      <section className="finexy-stats-row">
        {statCards.map((card) => {
          const IconComp = card.Icon
          return (
            <article
              key={card.title}
              className="finexy-stat-card is-clickable"
              onClick={() => navigate(card.to)}
            >
              <div className="finexy-stat-top">
                <span>{card.title}</span>
                <div className="finexy-stat-icon">
                  <IconComp size={18} />
                </div>
              </div>

              <div className="finexy-stat-middle">
                <strong>{card.value}</strong>
                <span className={`finexy-stat-badge ${card.badgeType}`}>
                  {card.badge}
                </span>
              </div>

              <p className="finexy-stat-foot">{card.footer}</p>
            </article>
          )
        })}
      </section>

      {/* BARIS 2: ALUR SELEKSI + KELOLA SISTEM */}
      <section className="finexy-middle-grid">
        <div className="finexy-panel">
          <div className="finexy-panel-head">
            <div>
              <h2>Alur &amp; Status Periode Seleksi</h2>
              <p>
                {approvedCount} dari {totalCount} pengajuan mahasiswa telah disetujui pada Tahap 1
              </p>
            </div>

            <span className={`finexy-period-chip ${isPeriodClosed ? 'closed' : 'open'}`}>
              <span className="finexy-chip-dot" />
              {isPeriodClosed ? 'Tahap 2 (Pradita Value) Dibuka' : 'Tahap 1 Sedang Dibuka'}
            </span>
          </div>

          <div className="finexy-stages-grid">
            {stages.map((st) => (
              <div key={st.step} className={`finexy-stage-box ${st.state}`}>
                <div className="finexy-stage-box-top">
                  <span className="finexy-stage-step">{st.step}</span>
                  <span className={`finexy-stage-pill ${st.state}`}>
                    {st.status}
                  </span>
                </div>

                <strong>{st.title}</strong>
                <p>{st.desc}</p>

                <div className="finexy-stage-bar">
                  <div
                    className="finexy-stage-bar-fill"
                    style={{ width: `${st.progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="finexy-period-footer">
            <div className="finexy-period-footer-copy">
              {isPeriodClosed ? (
                <>
                  <Unlock size={16} className="finexy-footer-icon" />
                  <span>
                    <strong>Pradita Value Sedang Terbuka:</strong> Finalis Top 3 per angkatan telah ditetapkan dan email kelulusan telah dikirim.
                  </span>
                </>
              ) : (
                <>
                  <Lock size={16} className="finexy-footer-icon" />
                  <span>
                    <strong>Pradita Value Masih Terkunci:</strong> Menyetujui berkas mahasiswa saat ini hanya memverifikasi Tahap 1 hingga periode ditutup.
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* KANAN: KELOLA SISTEM & TINDAKAN CEPAT */}
        <div className="finexy-panel">
          <div className="finexy-panel-head">
            <div>
              <h2>Kelola Sistem &amp; Tugas Prioritas</h2>
              <p>Akses cepat kontrol Superadmin &amp; verifikasi seleksi</p>
            </div>
          </div>

          <div className="finexy-tasks-stack">
            {quickTasks.map((task) => {
              const TaskIcon = task.Icon
              return (
                <div
                  key={task.id}
                  className="finexy-task-row"
                  onClick={() => task.onClick?.()}
                >
                  <div className="finexy-task-icon">
                    <TaskIcon size={18} />
                  </div>
                  <div className="finexy-task-copy">
                    <strong>{task.title}</strong>
                    <span>{task.desc}</span>
                  </div>
                  <button
                    type="button"
                    className="finexy-task-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      task.onClick?.()
                    }}
                  >
                    {task.btnLabel}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* BARIS 3: TABEL PENGAJUAN TERBARU */}
      <section className="finexy-panel finexy-table-panel">
        <div className="finexy-table-head">
          <div>
            <h2>Pengajuan Mahasiswa Terbaru</h2>
            <p>Daftar pengajuan seleksi Tahap 1 yang masuk ke dalam sistem</p>
          </div>

          <div className="finexy-table-tools">
            <div className="finexy-mini-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Cari nama / NIM..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="finexy-filter-select">
              <Filter size={14} />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="Semua">Semua Status</option>
                <option value="Perlu Ditinjau">Perlu Ditinjau</option>
                <option value="Perlu Revisi">Perlu Revisi</option>
                <option value="Disetujui">Disetujui</option>
              </select>
            </div>

            <button
              type="button"
              className="finexy-view-all-btn"
              onClick={() => navigate('/superadmin/daftar-mapres')}
            >
              Semua Pengajuan →
            </button>
          </div>
        </div>

        <div className="finexy-table-wrap">
          <table className="finexy-table">
            <thead>
              <tr>
                <th>NIM</th>
                <th>Tanggal Kirim</th>
                <th>Nama Mahasiswa</th>
                <th>Angkatan</th>
                <th>Kelengkapan</th>
                <th>Status</th>
                <th>Skor Tahap 1</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="finexy-table-empty">
                    Belum ada data pengajuan yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((item) => {
                  const statusClass =
                    item.status === 'Disetujui'
                      ? 'approved'
                      : item.status === 'Perlu Revisi'
                        ? 'revision'
                        : 'review'

                  const actionLabel =
                    item.status === 'Disetujui'
                      ? 'Lihat Detail'
                      : item.status === 'Perlu Revisi'
                        ? 'Tinjau Revisi'
                        : 'Verifikasi'

                  return (
                    <tr key={item.sub_id || item.nim}>
                      <td className="finexy-td-nim">{item.nim}</td>
                      <td className="finexy-td-date">
                        <Clock size={13} />
                        <span>{item.tanggal || '-'}</span>
                      </td>
                      <td>
                        <div className="finexy-student-cell">
                          <div className="finexy-student-avatar">
                            {item.initials || 'M'}
                          </div>
                          <div>
                            <strong>{item.name}</strong>
                            <span>Sistem Informasi</span>
                          </div>
                        </div>
                      </td>
                      <td>{item.angkatan}</td>
                      <td>
                        <span className="finexy-completeness-text">
                          {item.kelengkapan || '-'}
                        </span>
                      </td>
                      <td>
                        <span className={`finexy-status-pill ${statusClass}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="finexy-td-score">
                        {item.total_score != null
                          ? Number(item.total_score).toFixed(2)
                          : '0.00'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`finexy-row-btn ${
                            actionLabel === 'Verifikasi' ? 'primary' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (actionLabel === 'Verifikasi') {
                              navigate(`/superadmin/daftar-mapres/${item.nim}/verifikasi`)
                            } else if (actionLabel === 'Tinjau Revisi') {
                              navigate(`/superadmin/daftar-mapres/${item.nim}/revisi`)
                            } else {
                              navigate(`/superadmin/daftar-mapres/${item.nim}/detail`)
                            }
                          }}
                        >
                          {actionLabel}
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* BARIS 4: AKTIVITAS LOG SISTEM */}
      <section className="finexy-panel">
        <div className="finexy-panel-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="finexy-stat-icon" style={{ width: 34, height: 34 }}>
              <Activity size={17} />
            </div>
            <div>
              <h2>Log Aktivitas Sistem Terbaru</h2>
              <p>Audit aktivitas seluruh pengguna di SIPRESTASI (khusus Superadmin)</p>
            </div>
          </div>

          <button
            type="button"
            className="finexy-row-btn"
            onClick={loadDashboardData}
          >
            <RefreshCw size={13} />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div className="finexy-activity-list">
          {logActivities.length === 0 ? (
            <div className="finexy-table-empty">
              Belum ada aktivitas sistem yang tercatat.
            </div>
          ) : (
            logActivities.map((item) => (
              <div key={item.id} className="finexy-activity-row">
                <div className="finexy-activity-left">
                  <span className="finexy-activity-dot" />
                  <div>
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                  </div>
                </div>
                <time>{item.time}</time>
              </div>
            ))
          )}
        </div>
      </section>

      {/* MODAL KONFIRMASI TUTUP TAHAP 1 */}
      {periodModal === 'close' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !periodSubmitting && setPeriodModal(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <CheckCircle2 size={22} />
            </div>
            <h3>Tutup Periode Tahap 1 &amp; Buka Pradita Value?</h3>
            <p>
              Sistem akan mengunci pendaftaran Tahap 1, menetapkan{' '}
              <strong>Top 3 Mahasiswa per Angkatan</strong> dari berkas yang telah disetujui, serta membuka tahap{' '}
              <strong>Pradita Value</strong>.
            </p>
            <div className="finexy-modal-note">
              <strong>Notifikasi Email Otomatis:</strong> Setiap mahasiswa yang masuk Top 3 akan menerima email pemberitahuan kelulusan Tahap 1 untuk segera mengisi 3 Rekan Sejawat.
            </div>
            <div className="finexy-modal-actions">
              <button
                type="button"
                className="finexy-btn-ghost"
                disabled={periodSubmitting}
                onClick={() => setPeriodModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="finexy-btn-solid"
                disabled={periodSubmitting}
                onClick={handleClosePeriod}
              >
                {periodSubmitting
                  ? 'Memproses & Mengirim Email...'
                  : 'Ya, Tutup Tahap 1 & Buka Pradita Value'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUKA KEMBALI TAHAP 1 */}
      {periodModal === 'open' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !periodSubmitting && setPeriodModal(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon amber">
              <Unlock size={22} />
            </div>
            <h3>Buka Kembali Periode Tahap 1?</h3>
            <p>
              Membuka kembali periode Tahap 1 akan mengizinkan verifikasi berkas dilanjutkan dan{' '}
              <strong>mengunci kembali halaman Pradita Value</strong> pada sisi mahasiswa hingga periode ditutup kembali.
            </p>
            <div className="finexy-modal-actions">
              <button
                type="button"
                className="finexy-btn-ghost"
                disabled={periodSubmitting}
                onClick={() => setPeriodModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="finexy-btn-solid"
                disabled={periodSubmitting}
                onClick={handleOpenPeriod}
              >
                {periodSubmitting ? 'Memproses...' : 'Ya, Buka Tahap 1'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ATUR JADWAL PERIODE */}
      {periodModal === 'schedule' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !periodSubmitting && setPeriodModal(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <Calendar size={22} />
            </div>
            <h3>Atur Jadwal Periode Seleksi</h3>
            <p>Tentukan tahun ajaran serta rentang tanggal pelaksanaan seleksi Tahap 1.</p>

            <form onSubmit={handleSaveSchedule} className="finexy-schedule-form">
              <label>
                <span>Tahun Ajaran</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 2025/2026"
                  value={scheduleForm.tahun_ajaran}
                  onChange={(e) =>
                    setScheduleForm((prev) => ({ ...prev, tahun_ajaran: e.target.value }))
                  }
                />
              </label>

              <div className="finexy-schedule-row">
                <label>
                  <span>Tanggal Mulai</span>
                  <input
                    type="date"
                    required
                    value={scheduleForm.tanggal_mulai}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({ ...prev, tanggal_mulai: e.target.value }))
                    }
                  />
                </label>

                <label>
                  <span>Tanggal Selesai</span>
                  <input
                    type="date"
                    required
                    value={scheduleForm.tanggal_selesai}
                    onChange={(e) =>
                      setScheduleForm((prev) => ({
                        ...prev,
                        tanggal_selesai: e.target.value,
                      }))
                    }
                  />
                </label>
              </div>

              <div className="finexy-modal-actions">
                <button
                  type="button"
                  className="finexy-btn-ghost"
                  disabled={periodSubmitting}
                  onClick={() => setPeriodModal(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="finexy-btn-solid"
                  disabled={periodSubmitting}
                >
                  {periodSubmitting ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HASIL PENETAPAN TOP 3 */}
      {periodModal === 'result' && closeResult && (
        <div className="finexy-modal-backdrop" onClick={() => setPeriodModal(null)}>
          <div className="finexy-modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon green">
              <CheckCircle2 size={22} />
            </div>
            <h3>Tahap 2 (Pradita Value) Resmi Dibuka!</h3>
            <p>{closeResult.message}</p>

            {closeResult.finalists && closeResult.finalists.length > 0 ? (
              <div className="finexy-finalists-box">
                <div className="finexy-finalists-head">
                  <span>Finalis Top 3 yang Lolos Tahap 1</span>
                  <strong>{closeResult.emailsSent} Email Terkirim</strong>
                </div>
                <div className="finexy-finalists-list">
                  {closeResult.finalists.map((f) => (
                    <div key={f.sub_id} className="finexy-finalist-item">
                      <div>
                        <strong>
                          #{f.rank} {f.name}
                        </strong>
                        <span>
                          NIM {f.nim} • Angkatan {f.year} • {f.email}
                        </span>
                      </div>
                      <div className="finexy-finalist-right">
                        <strong>{Number(f.total_score).toFixed(2)} Poin</strong>
                        <span className="finexy-email-sent-badge">
                          {f.email_sent ? '✓ Email Terkirim' : 'Tersimpan'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="finexy-modal-note">
                Belum ada pengajuan mahasiswa berstatus Disetujui yang dapat dimasukkan ke dalam Top 3.
              </div>
            )}

            <div className="finexy-modal-actions">
              <button
                type="button"
                className="finexy-btn-solid"
                onClick={() => setPeriodModal(null)}
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

export default SuperadminDashboard
