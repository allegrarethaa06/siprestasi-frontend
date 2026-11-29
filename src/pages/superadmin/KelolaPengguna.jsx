import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Filter,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react'

import AdminShell, { usePortalShell } from '../../components/admin/AdminShell'
import {
  createSuperadminUser,
  deleteSuperadminUser,
  fetchUsers,
  updateSuperadminUserRole,
  updateSuperadminUserStatus,
} from '../../data/superadmin'

const ROLE_LABELS = {
  superadmin: 'Superadmin',
  admin: 'Administrator',
  dosen: 'Dosen',
  mahasiswa: 'Mahasiswa',
}

function KelolaPengguna() {
  const { user: currentUser } = usePortalShell()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('Semua Role')
  const [statusFilter, setStatusFilter] = useState('Semua Status')

  // Modal state: null | 'add' | 'edit' | 'status' | 'delete'
  const [modalType, setModalType] = useState(null)
  const [selectedUser, setSelectedUser] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'admin',
    induk: '',
    year: String(new Date().getFullYear()),
    is_kaprodi: false,
    password: '',
  })

  const loadUsers = useCallback(() => {
    setLoading(true)
    fetchUsers({ per_page: 100 })
      .then((res) => {
        if (Array.isArray(res?.data)) {
          const mapped = res.data.map((u) => {
            const initials = u.name
              ? u.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')
                  .toUpperCase()
              : 'U'
            return {
              id: Number(u.user_id),
              initials: initials || 'U',
              name: u.name || '-',
              email: u.email || '-',
              induk: u.induk || '-',
              year: u.year || '-',
              roleKey: u.role || 'mahasiswa',
              roleLabel: ROLE_LABELS[u.role] || u.role || '-',
              isKaprodi: Boolean(u.is_kaprodi),
              isActive: Boolean(u.is_active),
              statusLabel: u.is_active ? 'Aktif' : 'Nonaktif',
              createdAt: u.created_at
                ? new Date(u.created_at).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : '-',
            }
          })
          setUsers(mapped)
        }
      })
      .catch((err) => {
        setFeedback({
          type: 'error',
          text: err?.message || 'Gagal memuat daftar pengguna.',
        })
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const totalUsers = users.length
  const adminCount = users.filter(
    (u) => u.roleKey === 'admin' || u.roleKey === 'superadmin'
  ).length
  const dosenCount = users.filter((u) => u.roleKey === 'dosen').length
  const activeCount = users.filter((u) => u.isActive).length

  const filteredUsers = useMemo(() => {
    const keyword = search.toLowerCase().trim()
    return users.filter((u) => {
      const matchSearch =
        !keyword ||
        u.name.toLowerCase().includes(keyword) ||
        u.email.toLowerCase().includes(keyword) ||
        String(u.induk).toLowerCase().includes(keyword)

      const matchRole =
        roleFilter === 'Semua Role'
          ? true
          : roleFilter === 'pengelola'
            ? u.roleKey === 'admin' || u.roleKey === 'superadmin'
            : u.roleKey === roleFilter

      const matchStatus =
        statusFilter === 'Semua Status' || u.statusLabel === statusFilter

      return matchSearch && matchRole && matchStatus
    })
  }, [users, search, roleFilter, statusFilter])

  const resetFilters = () => {
    setSearch('')
    setRoleFilter('Semua Role')
    setStatusFilter('Semua Status')
  }

  const openAddModal = () => {
    setSelectedUser(null)
    setFormData({
      name: '',
      email: '',
      role: 'admin',
      induk: '',
      year: String(new Date().getFullYear()),
      is_kaprodi: false,
      password: '',
    })
    setModalType('add')
  }

  const openEditModal = (u) => {
    setSelectedUser(u)
    setFormData({
      name: u.name,
      email: u.email,
      role: u.roleKey,
      induk: u.induk === '-' ? '' : String(u.induk),
      year: u.year === '-' ? '' : String(u.year),
      is_kaprodi: u.isKaprodi,
      password: '',
    })
    setModalType('edit')
  }

  const handleSaveUser = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)

    try {
      if (modalType === 'add') {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          role: formData.role,
          induk: formData.induk.trim() || null,
          year: formData.year.trim() || String(new Date().getFullYear()),
          is_kaprodi: formData.role === 'dosen' ? Boolean(formData.is_kaprodi) : false,
        }
        if (formData.password.trim()) {
          payload.password = formData.password
        }
        await createSuperadminUser(payload)
        setFeedback({
          type: 'success',
          text: `Akun ${payload.name} (${ROLE_LABELS[payload.role]}) berhasil ditambahkan.`,
        })
      } else if (modalType === 'edit' && selectedUser) {
        await updateSuperadminUserRole(selectedUser.id, {
          role: formData.role,
          is_kaprodi: formData.role === 'dosen' ? Boolean(formData.is_kaprodi) : false,
        })
        setFeedback({
          type: 'success',
          text: `Hak akses ${selectedUser.name} berhasil diperbarui.`,
        })
      }

      setModalType(null)
      setSelectedUser(null)
      loadUsers()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menyimpan data pengguna.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmToggleStatus = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    setFeedback(null)
    try {
      const nextActive = !selectedUser.isActive
      await updateSuperadminUserStatus(selectedUser.id, nextActive)
      setFeedback({
        type: 'success',
        text: `Status ${selectedUser.name} berhasil diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}.`,
      })
      setModalType(null)
      setSelectedUser(null)
      loadUsers()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengubah status pengguna.',
      })
      setModalType(null)
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!selectedUser) return
    setSubmitting(true)
    setFeedback(null)
    try {
      await deleteSuperadminUser(selectedUser.id)
      setFeedback({
        type: 'success',
        text: `Akun ${selectedUser.name} berhasil dihapus (soft delete).`,
      })
      setModalType(null)
      setSelectedUser(null)
      loadUsers()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menghapus pengguna.',
      })
      setModalType(null)
    } finally {
      setSubmitting(false)
    }
  }

  const summaryCards = [
    {
      title: 'Total Pengguna',
      value: totalUsers,
      badge: 'Semua Role',
      badgeType: 'neutral',
      footer: 'Seluruh akun terdaftar di sistem',
      selected: roleFilter === 'Semua Role' && statusFilter === 'Semua Status',
      onClick: resetFilters,
      Icon: Users,
    },
    {
      title: 'Admin & Superadmin',
      value: adminCount,
      badge: 'Pengelola',
      badgeType: 'rose',
      footer: 'Administrator & Superadmin',
      selected: roleFilter === 'pengelola',
      onClick: () => setRoleFilter('pengelola'),
      Icon: ShieldCheck,
    },
    {
      title: 'Dosen Penilai',
      value: dosenCount,
      badge: 'Evaluator',
      badgeType: 'amber',
      footer: 'Dosen & Kaprodi Pradita Value',
      selected: roleFilter === 'dosen',
      onClick: () => setRoleFilter('dosen'),
      Icon: UserCheck,
    },
    {
      title: 'Akun Aktif',
      value: activeCount,
      badge: `${totalUsers > 0 ? Math.round((activeCount / totalUsers) * 100) : 0}% Aktif`,
      badgeType: 'green',
      footer: 'Dapat login ke portal',
      selected: statusFilter === 'Aktif',
      onClick: () => setStatusFilter('Aktif'),
      Icon: CheckCircle2,
    },
  ]

  return (
    <AdminShell
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Cari nama, email, atau NIM/NIDN..."
    >
      {/* PAGE HEADER */}
      <div className="finexy-page-header">
        <div>
          <h1>Kelola Pengguna &amp; Hak Akses</h1>
          <p>
            Tambah pengguna baru, ubah peran Admin/Dosen/Superadmin, atau aktifkan dan nonaktifkan akun.
          </p>
        </div>

        <div className="finexy-header-controls">
          <button
            type="button"
            className="finexy-stage-btn primary"
            onClick={openAddModal}
          >
            <Plus size={15} />
            <span>Tambah Pengguna</span>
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
            <h2>Daftar Pengguna Terdaftar</h2>
            <p>
              Menampilkan {filteredUsers.length} dari {totalUsers} pengguna
            </p>
          </div>

          <div className="finexy-table-tools">
            <div className="finexy-mini-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Cari nama / email / induk..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="finexy-filter-select">
              <Filter size={14} />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="Semua Role">Semua Role</option>
                <option value="pengelola">Admin &amp; Superadmin</option>
                <option value="superadmin">Superadmin</option>
                <option value="admin">Administrator</option>
                <option value="dosen">Dosen</option>
                <option value="mahasiswa">Mahasiswa</option>
              </select>
            </div>

            <div className="finexy-filter-select">
              <Filter size={14} />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="Semua Status">Semua Status</option>
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>

            {(search || roleFilter !== 'Semua Role' || statusFilter !== 'Semua Status') && (
              <button
                type="button"
                className="finexy-row-btn"
                onClick={resetFilters}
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
                <th>Pengguna</th>
                <th>Email</th>
                <th>NIM / NIDN</th>
                <th>Role</th>
                <th>Status</th>
                <th>Terdaftar</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="finexy-table-empty">
                    Memuat data pengguna...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="finexy-table-empty">
                    Tidak ada pengguna yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = Number(currentUser?.user_id) === u.id
                  const rolePillClass =
                    u.roleKey === 'superadmin'
                      ? 'approved'
                      : u.roleKey === 'admin'
                        ? 'review'
                        : u.roleKey === 'dosen'
                          ? 'revision'
                          : 'neutral'

                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="finexy-student-cell">
                          <div className="finexy-student-avatar">
                            {u.initials}
                          </div>
                          <div>
                            <strong>
                              {u.name} {isSelf ? '(Anda)' : ''}
                            </strong>
                            <span>
                              {u.isKaprodi ? 'Kaprodi' : `Angkatan/Thn ${u.year}`}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>{u.email}</td>
                      <td className="finexy-td-nim">{u.induk}</td>
                      <td>
                        <span className={`finexy-status-pill ${rolePillClass}`}>
                          {u.roleLabel}
                          {u.isKaprodi ? ' • Kaprodi' : ''}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`finexy-status-pill ${
                            u.isActive ? 'approved' : 'revision'
                          }`}
                        >
                          {u.statusLabel}
                        </span>
                      </td>
                      <td>{u.createdAt}</td>
                      <td>
                        <div className="finexy-row-actions">
                          <button
                            type="button"
                            className="finexy-row-btn"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'Tidak dapat mengubah role akun sendiri'
                                : 'Ubah role / hak akses'
                            }
                            onClick={() => openEditModal(u)}
                          >
                            Edit Role
                          </button>

                          <button
                            type="button"
                            className={`finexy-row-btn ${u.isActive ? '' : 'primary'}`}
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'Tidak dapat menonaktifkan akun sendiri'
                                : u.isActive
                                  ? 'Nonaktifkan akun'
                                  : 'Aktifkan akun'
                            }
                            onClick={() => {
                              setSelectedUser(u)
                              setModalType('status')
                            }}
                          >
                            {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>

                          <button
                            type="button"
                            className="finexy-row-btn danger"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'Tidak dapat menghapus akun sendiri'
                                : 'Hapus pengguna'
                            }
                            onClick={() => {
                              setSelectedUser(u)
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

      {/* MODAL ADD / EDIT */}
      {(modalType === 'add' || modalType === 'edit') && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <UserPlus size={20} />
            </div>
            <h3>
              {modalType === 'add' ? 'Tambah Pengguna Baru' : `Ubah Role: ${selectedUser?.name}`}
            </h3>
            <p>
              {modalType === 'add'
                ? 'Buat akun baru untuk Administrator, Dosen, Mahasiswa, atau Superadmin.'
                : 'Perbarui peran dan hak akses pengguna pada sistem SIPRESTASI.'}
            </p>

            <form onSubmit={handleSaveUser} className="finexy-schedule-form">
              {modalType === 'add' && (
                <>
                  <label>
                    <span>Nama Lengkap</span>
                    <input
                      type="text"
                      required
                      placeholder="Masukkan nama lengkap"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, name: e.target.value }))
                      }
                    />
                  </label>

                  <label>
                    <span>Alamat Email</span>
                    <input
                      type="email"
                      required
                      placeholder="nama@pradita.ac.id"
                      value={formData.email}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, email: e.target.value }))
                      }
                    />
                  </label>

                  <div className="finexy-schedule-row">
                    <label>
                      <span>NIM / NIDN (Opsional)</span>
                      <input
                        type="text"
                        placeholder="Nomor induk"
                        value={formData.induk}
                        onChange={(e) =>
                          setFormData((p) => ({ ...p, induk: e.target.value }))
                        }
                      />
                    </label>

                    <label>
                      <span>Angkatan / Tahun</span>
                      <input
                        type="text"
                        placeholder="2025"
                        value={formData.year}
                        onChange={(e) =>
                          setFormData((p) => ({ ...p, year: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                </>
              )}

              <label>
                <span>Peran (Role)</span>
                <select
                  value={formData.role}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      role: e.target.value,
                      is_kaprodi: e.target.value === 'dosen' ? p.is_kaprodi : false,
                    }))
                  }
                >
                  <option value="admin">Administrator</option>
                  <option value="dosen">Dosen</option>
                  <option value="mahasiswa">Mahasiswa</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </label>

              {formData.role === 'dosen' && (
                <label className="finexy-checkbox-row">
                  <input
                    type="checkbox"
                    checked={formData.is_kaprodi}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, is_kaprodi: e.target.checked }))
                    }
                  />
                  <span>Tetapkan sebagai Kaprodi</span>
                </label>
              )}

              {modalType === 'add' && (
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
              )}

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
                  {submitting
                    ? 'Menyimpan...'
                    : modalType === 'add'
                      ? 'Tambah Pengguna'
                      : 'Simpan Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRM STATUS */}
      {modalType === 'status' && selectedUser && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className={`finexy-modal-icon ${selectedUser.isActive ? 'amber' : 'green'}`}>
              <ShieldCheck size={20} />
            </div>
            <h3>
              {selectedUser.isActive ? 'Nonaktifkan Pengguna?' : 'Aktifkan Pengguna?'}
            </h3>
            <p>
              {selectedUser.isActive
                ? `Akun ${selectedUser.name} (${selectedUser.email}) akan langsung kehilangan akses login ke SIPRESTASI.`
                : `Akun ${selectedUser.name} (${selectedUser.email}) akan diaktifkan kembali.`}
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
                className={selectedUser.isActive ? 'finexy-btn-danger' : 'finexy-btn-solid'}
                disabled={submitting}
                onClick={handleConfirmToggleStatus}
              >
                {submitting
                  ? 'Memproses...'
                  : selectedUser.isActive
                    ? 'Ya, Nonaktifkan'
                    : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRM DELETE */}
      {modalType === 'delete' && selectedUser && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon amber">
              <Trash2 size={20} />
            </div>
            <h3>Hapus Pengguna?</h3>
            <p>
              Pengguna <strong>{selectedUser.name}</strong> akan dihapus dari daftar aktif. Riwayat pengajuan &amp; ranking yang sudah ada tetap aman di arsip database.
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
                onClick={handleConfirmDelete}
              >
                {submitting ? 'Menghapus...' : 'Ya, Hapus Pengguna'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

export default KelolaPengguna
