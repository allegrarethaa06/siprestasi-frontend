import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  Filter,
  GraduationCap,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'

import AdminShell from '../../components/admin/AdminShell'
import {
  createSuperadminUser,
  deleteSuperadminUser,
  fetchUsers,
  updateSuperadminUserStatus,
  verifyKrsManual,
} from '../../data/superadmin'

const KRS_LABELS = {
  terverifikasi: 'Terverifikasi',
  pending: 'Menunggu Verifikasi',
  ditolak: 'Ditolak',
}

function KelolaMahasiswa() {
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [search, setSearch] = useState('')
  const [yearFilter, setYearFilter] = useState('Semua Angkatan')
  const [krsFilter, setKrsFilter] = useState('Semua Status')

  // Modal: null | 'add' | 'detail' | 'delete'
  const [modalType, setModalType] = useState(null)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    nim: '',
    angkatan: '2025',
    password: '',
  })

  const loadStudents = useCallback(() => {
    setLoading(true)
    fetchUsers({ role: 'mahasiswa', per_page: 100 })
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const mapped = res.data.map((u) => {
            const initials = u.name
              ? u.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((word) => word.charAt(0))
                  .join('')
                  .toUpperCase()
              : 'M'
            const nim = u.induk || (u.email ? u.email.split('@')[0] : '-')
            return {
              id: Number(u.user_id || u.id),
              initials: initials || 'M',
              name: u.name || '-',
              email: u.email || '-',
              nim,
              prodi: 'S1 Sistem Informasi',
              angkatan: String(u.year || '-'),
              isActive: u.is_active !== false,
              statusLabel: u.is_active === false ? 'Nonaktif' : 'Aktif',
              krsStatus: u.status_verifikasi || 'pending',
              hasKrs: Boolean(u.krs_path),
              krsUrl: u.krs_path ? `/api/admin/users/${u.user_id}/krs` : null,
            }
          })
          setStudents(mapped)
        }
      })
      .catch((err) => {
        setFeedback({
          type: 'error',
          text: err?.message || 'Gagal memuat data mahasiswa.',
        })
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadStudents()
  }, [loadStudents])

  const totalStudents = students.length
  const countByYear = (yr) => students.filter((s) => s.angkatan === String(yr)).length

  const filteredStudents = useMemo(() => {
    const keyword = search.toLowerCase().trim()
    return students.filter((student) => {
      const matchSearch =
        !keyword ||
        student.name.toLowerCase().includes(keyword) ||
        String(student.nim).toLowerCase().includes(keyword) ||
        student.email.toLowerCase().includes(keyword)

      const matchYear =
        yearFilter === 'Semua Angkatan' || student.angkatan === yearFilter

      const matchKrs =
        krsFilter === 'Semua Status' || student.krsStatus === krsFilter

      return matchSearch && matchYear && matchKrs
    })
  }, [students, search, yearFilter, krsFilter])

  const resetFilter = () => {
    setSearch('')
    setYearFilter('Semua Angkatan')
    setKrsFilter('Semua Status')
  }

  const handleAddStudent = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        role: 'mahasiswa',
        induk: formData.nim.trim(),
        year: formData.angkatan,
      }
      if (formData.password.trim()) {
        payload.password = formData.password
      }
      await createSuperadminUser(payload)
      setFeedback({
        type: 'success',
        text: `Mahasiswa ${payload.name} (${payload.induk}) berhasil ditambahkan.`,
      })
      setModalType(null)
      setFormData({
        name: '',
        email: '',
        nim: '',
        angkatan: '2025',
        password: '',
      })
      loadStudents()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menambahkan mahasiswa.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyKrs = async (student, status) => {
    setSubmitting(true)
    setFeedback(null)
    try {
      await verifyKrsManual(student.id, status)
      setFeedback({
        type: 'success',
        text: `Status verifikasi KRS ${student.name} diubah menjadi ${KRS_LABELS[status] || status}.`,
      })
      if (selectedStudent?.id === student.id) {
        setSelectedStudent((prev) => (prev ? { ...prev, krsStatus: status } : prev))
      }
      loadStudents()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal memperbarui status KRS.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (student) => {
    setSubmitting(true)
    setFeedback(null)
    try {
      const nextActive = !student.isActive
      await updateSuperadminUserStatus(student.id, nextActive)
      setFeedback({
        type: 'success',
        text: `Akun ${student.name} diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}.`,
      })
      if (selectedStudent?.id === student.id) {
        setSelectedStudent((prev) =>
          prev
            ? {
                ...prev,
                isActive: nextActive,
                statusLabel: nextActive ? 'Aktif' : 'Nonaktif',
              }
            : prev
        )
      }
      loadStudents()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengubah status akun mahasiswa.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteStudent = async () => {
    if (!selectedStudent) return
    setSubmitting(true)
    setFeedback(null)
    try {
      await deleteSuperadminUser(selectedStudent.id)
      setFeedback({
        type: 'success',
        text: `Akun mahasiswa ${selectedStudent.name} berhasil dihapus.`,
      })
      setModalType(null)
      setSelectedStudent(null)
      loadStudents()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menghapus akun mahasiswa.',
      })
      setModalType(null)
    } finally {
      setSubmitting(false)
    }
  }

  const summaryCards = [
    {
      title: 'Total Mahasiswa',
      value: totalStudents,
      badge: 'Terdaftar',
      badgeType: 'neutral',
      footer: 'Seluruh akun mahasiswa aktif & nonaktif',
      selected: yearFilter === 'Semua Angkatan' && krsFilter === 'Semua Status',
      onClick: resetFilter,
      Icon: GraduationCap,
    },
    {
      title: 'Angkatan 2024',
      value: countByYear(2024),
      badge: 'Cohort 2024',
      badgeType: 'rose',
      footer: 'Mahasiswa terdaftar angkatan 2024',
      selected: yearFilter === '2024',
      onClick: () => setYearFilter('2024'),
      Icon: Layers,
    },
    {
      title: 'Angkatan 2025',
      value: countByYear(2025),
      badge: 'Cohort 2025',
      badgeType: 'amber',
      footer: 'Mahasiswa terdaftar angkatan 2025',
      selected: yearFilter === '2025',
      onClick: () => setYearFilter('2025'),
      Icon: Layers,
    },
    {
      title: 'Angkatan 2026',
      value: countByYear(2026),
      badge: 'Cohort 2026',
      badgeType: 'green',
      footer: 'Mahasiswa terdaftar angkatan 2026',
      selected: yearFilter === '2026',
      onClick: () => setYearFilter('2026'),
      Icon: Layers,
    },
  ]

  return (
    <AdminShell
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Cari nama, NIM, atau email mahasiswa..."
    >
      {/* PAGE HEADER */}
      <div className="finexy-page-header">
        <div>
          <h1>Kelola Data Mahasiswa</h1>
          <p>
            Pantau mahasiswa terdaftar, tinjau berkas KRS, verifikasi akun, dan tambah mahasiswa baru.
          </p>
        </div>

        <div className="finexy-header-controls">
          <button
            type="button"
            className="finexy-stage-btn primary"
            onClick={() => {
              setFormData({
                name: '',
                email: '',
                nim: '',
                angkatan: '2025',
                password: '',
              })
              setModalType('add')
            }}
          >
            <Plus size={15} />
            <span>Tambah Mahasiswa</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`finexy-alert-banner ${feedback.type}`}>
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            ✕
          </button>
        </div>
      )}

      {/* 4 STAT CARDS */}
      <section className="finexy-stats-row">
        {summaryCards.map((card) => {
          const IconComp = card.Icon
          return (
            <article
              key={card.title}
              className={`finexy-stat-card is-clickable ${card.selected ? 'is-selected' : ''}`}
              onClick={card.onClick}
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

      {/* TABLE */}
      <section className="finexy-panel finexy-table-panel">
        <div className="finexy-table-head">
          <div>
            <h2>Daftar Mahasiswa SIPRESTASI</h2>
            <p>
              Menampilkan {filteredStudents.length} dari {totalStudents} mahasiswa
            </p>
          </div>

          <div className="finexy-table-tools">
            <div className="finexy-mini-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Cari nama / NIM / email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="finexy-filter-select">
              <Filter size={14} />
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="Semua Angkatan">Semua Angkatan</option>
                <option value="2024">Angkatan 2024</option>
                <option value="2025">Angkatan 2025</option>
                <option value="2026">Angkatan 2026</option>
              </select>
            </div>

            <div className="finexy-filter-select">
              <FileCheck2 size={14} />
              <select
                value={krsFilter}
                onChange={(e) => setKrsFilter(e.target.value)}
              >
                <option value="Semua Status">Semua Status KRS</option>
                <option value="terverifikasi">Terverifikasi</option>
                <option value="pending">Menunggu Verifikasi</option>
                <option value="ditolak">Ditolak</option>
              </select>
            </div>

            {(search || yearFilter !== 'Semua Angkatan' || krsFilter !== 'Semua Status') && (
              <button
                type="button"
                className="finexy-row-btn"
                onClick={resetFilter}
              >
                <X size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="finexy-table-wrap">
          <table className="finexy-table">
            <thead>
              <tr>
                <th>NIM</th>
                <th>Mahasiswa</th>
                <th>Angkatan</th>
                <th>Verifikasi KRS</th>
                <th>Status Akun</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="finexy-table-empty">
                    Memuat data mahasiswa...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="finexy-table-empty">
                    Tidak ada mahasiswa yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  const krsPillClass =
                    student.krsStatus === 'terverifikasi'
                      ? 'approved'
                      : student.krsStatus === 'ditolak'
                        ? 'revision'
                        : 'review'

                  return (
                    <tr key={student.id}>
                      <td className="finexy-td-nim">{student.nim}</td>
                      <td>
                        <div className="finexy-student-cell">
                          <div className="finexy-student-avatar">
                            {student.initials}
                          </div>
                          <div>
                            <strong>{student.name}</strong>
                            <span>{student.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>{student.angkatan}</td>
                      <td>
                        <span className={`finexy-status-pill ${krsPillClass}`}>
                          {KRS_LABELS[student.krsStatus] || student.krsStatus}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`finexy-status-pill ${
                            student.isActive ? 'approved' : 'revision'
                          }`}
                        >
                          {student.statusLabel}
                        </span>
                      </td>
                      <td>
                        <div className="finexy-row-actions">
                          <button
                            type="button"
                            className="finexy-row-btn primary"
                            onClick={() => {
                              setSelectedStudent(student)
                              setModalType('detail')
                            }}
                          >
                            <Eye size={13} />
                            <span>Detail &amp; KRS</span>
                          </button>

                          <button
                            type="button"
                            className="finexy-row-btn"
                            disabled={submitting}
                            onClick={() => handleToggleActive(student)}
                          >
                            {student.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>

                          <button
                            type="button"
                            className="finexy-row-btn danger"
                            disabled={submitting}
                            onClick={() => {
                              setSelectedStudent(student)
                              setModalType('delete')
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* MODAL ADD MAHASISWA */}
      {modalType === 'add' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <GraduationCap size={20} />
            </div>
            <h3>Tambah Mahasiswa Baru</h3>
            <p>Buat akun mahasiswa yang langsung aktif dan terverifikasi di SIPRESTASI.</p>

            <form onSubmit={handleAddStudent} className="finexy-schedule-form">
              <label>
                <span>Nama Lengkap</span>
                <input
                  type="text"
                  required
                  placeholder="Masukkan nama lengkap mahasiswa"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </label>

              <label>
                <span>Email Kampus</span>
                <input
                  type="email"
                  required
                  placeholder="nama@student.pradita.ac.id"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, email: e.target.value }))
                  }
                />
              </label>

              <div className="finexy-schedule-row">
                <label>
                  <span>NIM</span>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 2410101001"
                    value={formData.nim}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, nim: e.target.value }))
                    }
                  />
                </label>

                <label>
                  <span>Angkatan</span>
                  <select
                    value={formData.angkatan}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, angkatan: e.target.value }))
                    }
                  >
                    <option value="2024">2024</option>
                    <option value="2025">2025</option>
                    <option value="2026">2026</option>
                  </select>
                </label>
              </div>

              <label>
                <span>Password Awal (Opsional, minimal 8 karakter)</span>
                <input
                  type="password"
                  minLength={8}
                  placeholder="Kosongkan untuk generate otomatis"
                  value={formData.password}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, password: e.target.value }))
                  }
                />
              </label>

              <div className="finexy-modal-actions">
                <button
                  type="button"
                  className="finexy-btn-ghost"
                  disabled={submitting}
                  onClick={() => setModalType(null)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="finexy-btn-solid"
                  disabled={submitting}
                >
                  {submitting ? 'Menyimpan...' : 'Tambah Mahasiswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL & VERIFIKASI KRS */}
      {modalType === 'detail' && selectedStudent && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <CheckCircle2 size={20} />
            </div>
            <h3>Detail &amp; Verifikasi KRS Mahasiswa</h3>
            <p>Periksa identitas akun dan kelola status verifikasi KRS mahasiswa.</p>

            <div className="finexy-detail-grid">
              <div className="finexy-detail-item">
                <span>Nama Mahasiswa</span>
                <strong>{selectedStudent.name}</strong>
              </div>
              <div className="finexy-detail-item">
                <span>NIM</span>
                <strong>{selectedStudent.nim}</strong>
              </div>
              <div className="finexy-detail-item">
                <span>Email</span>
                <strong>{selectedStudent.email}</strong>
              </div>
              <div className="finexy-detail-item">
                <span>Angkatan / Status Akun</span>
                <strong>
                  {selectedStudent.angkatan} • {selectedStudent.statusLabel}
                </strong>
              </div>
            </div>

            <div className="finexy-modal-note" style={{ marginBottom: 14 }}>
              <strong>Status Verifikasi KRS:</strong>{' '}
              {KRS_LABELS[selectedStudent.krsStatus] || selectedStudent.krsStatus}
              {selectedStudent.krsUrl ? (
                <div style={{ marginTop: 8 }}>
                  <a
                    href={selectedStudent.krsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="finexy-row-btn"
                    style={{ display: 'inline-flex', textDecoration: 'none' }}
                  >
                    <Eye size={13} />
                    <span>Buka File KRS</span>
                  </a>
                </div>
              ) : (
                <div style={{ marginTop: 4 }}>
                  Mahasiswa ini belum memiliki file KRS tersimpan.
                </div>
              )}
            </div>

            <div className="finexy-modal-actions" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="finexy-btn-solid"
                  disabled={submitting || selectedStudent.krsStatus === 'terverifikasi'}
                  onClick={() => handleVerifyKrs(selectedStudent, 'terverifikasi')}
                >
                  Setujui KRS
                </button>
                <button
                  type="button"
                  className="finexy-btn-danger"
                  disabled={submitting || selectedStudent.krsStatus === 'ditolak'}
                  onClick={() => handleVerifyKrs(selectedStudent, 'ditolak')}
                >
                  Tolak KRS
                </button>
              </div>

              <button
                type="button"
                className="finexy-btn-ghost"
                disabled={submitting}
                onClick={() => setModalType(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRM DELETE */}
      {modalType === 'delete' && selectedStudent && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon amber">
              <Trash2 size={20} />
            </div>
            <h3>Hapus Akun Mahasiswa?</h3>
            <p>
              Akun <strong>{selectedStudent.name}</strong> ({selectedStudent.nim}) akan dihapus (soft delete). Riwayat seleksi yang pernah ada tetap terjaga.
            </p>
            <div className="finexy-modal-actions">
              <button
                type="button"
                className="finexy-btn-ghost"
                disabled={submitting}
                onClick={() => setModalType(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="finexy-btn-danger"
                disabled={submitting}
                onClick={handleDeleteStudent}
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus Mahasiswa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

export default KelolaMahasiswa
