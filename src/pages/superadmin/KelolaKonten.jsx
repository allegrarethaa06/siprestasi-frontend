import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  Lock,
  Plus,
  Search,
  Unlock,
} from 'lucide-react'

import AdminShell from '../../components/admin/AdminShell'
import {
  addQuestionnaireQuestion,
  closeSelectionPeriod,
  createQuestionnaire,
  fetchActiveQuestionnaire,
  fetchCurrentPeriod,
  openSelectionPeriod,
  savePeriodSchedule,
} from '../../data/superadmin'

function KelolaKonten() {
  const [period, setPeriod] = useState(null)
  const [questionnaire, setQuestionnaire] = useState(null)
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)
  const [search, setSearch] = useState('')

  // Modal: null | 'schedule' | 'questionnaire' | 'question' | 'detail'
  const [modalType, setModalType] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [detailItem, setDetailItem] = useState(null)

  const [scheduleForm, setScheduleForm] = useState({
    tahun_ajaran: '2025/2026',
    tanggal_mulai: '',
    tanggal_selesai: '',
  })

  const [templateForm, setTemplateForm] = useState({
    year: '2025/2026',
    head: 'Kuesioner Penilaian Pradita Value',
    subhead: 'Evaluasi karakter 3 rekan sejawat & 2 dosen penilai',
  })

  const [questionForm, setQuestionForm] = useState({
    head: '',
    subhead: '',
    weight: 20,
  })

  const loadContentData = useCallback(() => {
    setLoading(true)
    Promise.allSettled([fetchCurrentPeriod(), fetchActiveQuestionnaire()])
      .then(([periodRes, questRes]) => {
        if (periodRes.status === 'fulfilled' && periodRes.value?.data) {
          const p = periodRes.value.data
          setPeriod(p)
          setScheduleForm({
            tahun_ajaran: p.tahun_ajaran || '2025/2026',
            tanggal_mulai: p.tanggal_mulai || '',
            tanggal_selesai: p.tanggal_selesai || '',
          })
        }
        if (questRes.status === 'fulfilled' && questRes.value?.data) {
          const d = questRes.value.data
          setQuestionnaire(d.questionnaire || null)
          setQuestions(Array.isArray(d.questions) ? d.questions : [])
        } else {
          setQuestionnaire(null)
          setQuestions([])
        }
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadContentData()
    const onRefresh = () => loadContentData()
    window.addEventListener('siprestasi:refresh-portal', onRefresh)
    return () => window.removeEventListener('siprestasi:refresh-portal', onRefresh)
  }, [loadContentData])

  const isClosed = Boolean(
    period?.is_closed === true ||
      period?.is_closed === 1 ||
      period?.is_closed === '1' ||
      period?.is_closed === 't'
  )

  const filteredQuestions = useMemo(() => {
    const kw = search.toLowerCase().trim()
    if (!kw) return questions
    return questions.filter(
      (q) =>
        (q.head || '').toLowerCase().includes(kw) ||
        (q.subhead || '').toLowerCase().includes(kw)
    )
  }, [questions, search])

  const totalWeight = useMemo(
    () => questions.reduce((sum, q) => sum + Number(q.weight || 0), 0),
    [questions]
  )

  const handleSaveSchedule = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)
    try {
      await savePeriodSchedule(scheduleForm)
      setFeedback({
        type: 'success',
        text: 'Jadwal periode seleksi berhasil diperbarui.',
      })
      setModalType(null)
      loadContentData()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal memperbarui jadwal periode.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleTogglePeriod = async () => {
    setSubmitting(true)
    setFeedback(null)
    try {
      if (isClosed) {
        await openSelectionPeriod()
        setFeedback({
          type: 'success',
          text: 'Periode Tahap 1 dibuka kembali & Pradita Value dikunci.',
        })
      } else {
        await closeSelectionPeriod()
        setFeedback({
          type: 'success',
          text: 'Periode Tahap 1 ditutup & Pradita Value dibuka.',
        })
      }
      loadContentData()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengubah status periode.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateTemplate = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)
    try {
      await createQuestionnaire(templateForm)
      setFeedback({
        type: 'success',
        text: 'Template kuesioner Pradita Value baru berhasil dibuat dan diaktifkan.',
      })
      setModalType(null)
      loadContentData()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal membuat template kuesioner.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddQuestion = async (e) => {
    e.preventDefault()
    if (!questionnaire?.quiz_id) return
    setSubmitting(true)
    setFeedback(null)
    try {
      await addQuestionnaireQuestion(questionnaire.quiz_id, {
        head: questionForm.head.trim(),
        subhead: questionForm.subhead.trim(),
        weight: Number(questionForm.weight) || 20,
      })
      setFeedback({
        type: 'success',
        text: 'Pertanyaan Pradita Value baru berhasil ditambahkan.',
      })
      setModalType(null)
      setQuestionForm({ head: '', subhead: '', weight: 20 })
      loadContentData()
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal menambahkan pertanyaan kuesioner.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const summaryCards = [
    {
      title: 'Tahun Ajaran Aktif',
      value: period?.tahun_ajaran || '-',
      badge: 'Periode',
      badgeType: 'neutral',
      footer: `${period?.tanggal_mulai || '-'} s/d ${period?.tanggal_selesai || '-'}`,
      onClick: () => setModalType('schedule'),
      Icon: Calendar,
    },
    {
      title: 'Status Seleksi Tahap 1',
      value: isClosed ? 'Ditutup' : 'Dibuka',
      badge: isClosed ? 'PV Aktif' : 'Tahap 1',
      badgeType: isClosed ? 'amber' : 'green',
      footer: period?.is_final_published ? 'Hasil akhir dipublikasikan' : 'Hasil akhir belum dipublikasikan',
      onClick: handleTogglePeriod,
      Icon: isClosed ? Lock : Unlock,
    },
    {
      title: 'Template Kuesioner PV',
      value: questionnaire ? 'Aktif' : 'Kosong',
      badge: questionnaire?.year || 'Belum ada',
      badgeType: questionnaire ? 'green' : 'rose',
      footer: questionnaire?.head || 'Buat template kuesioner baru',
      onClick: () => setModalType('questionnaire'),
      Icon: FileText,
    },
    {
      title: 'Pertanyaan Pradita Value',
      value: questions.length,
      badge: `Total Bobot ${totalWeight}`,
      badgeType: 'rose',
      footer: 'Indikator kuesioner aktif',
      onClick: () =>
        questionnaire ? setModalType('question') : setModalType('questionnaire'),
      Icon: ClipboardList,
    },
  ]

  return (
    <AdminShell
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Cari judul pertanyaan kuesioner..."
    >
      {/* HEADER */}
      <div className="finexy-page-header">
        <div>
          <h1>Kelola Konten &amp; Konfigurasi</h1>
          <p>
            Kelola jadwal periode seleksi Mapres dan template kuesioner penilaian Pradita Value.
          </p>
        </div>

        <div className="finexy-header-controls">
          <button
            type="button"
            className="finexy-date-pill"
            onClick={() => setModalType('schedule')}
          >
            <Calendar size={15} />
            <span>Atur Jadwal Periode</span>
          </button>

          <button
            type="button"
            className="finexy-stage-btn primary"
            onClick={() => setModalType('questionnaire')}
          >
            <Plus size={15} />
            <span>Template Kuesioner Baru</span>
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

      {/* STAT CARDS */}
      <section className="finexy-stats-row">
        {summaryCards.map((card) => {
          const IconComp = card.Icon
          return (
            <article
              key={card.title}
              className="finexy-stat-card"
              style={{ cursor: 'pointer' }}
              onClick={card.onClick}
            >
              <div className="finexy-stat-top">
                <span>{card.title}</span>
                <div className="finexy-stat-icon">
                  <IconComp size={18} />
                </div>
              </div>
              <div className="finexy-stat-middle">
                <strong style={{ fontSize: typeof card.value === 'string' && card.value.length > 6 ? 20 : undefined }}>
                  {card.value}
                </strong>
                <span className={`finexy-stat-badge ${card.badgeType}`}>
                  {card.badge}
                </span>
              </div>
              <p className="finexy-stat-foot">{card.footer}</p>
            </article>
          )
        })}
      </section>

      {/* PANEL 1: INFORMASI PERIODE */}
      <section className="finexy-panel">
        <div className="finexy-panel-head">
          <div>
            <h2>Informasi Periode Seleksi Saat Ini</h2>
            <p>
              Pengaturan periode aktif menentukan jadwal pendaftaran dan pembukaan tahap Pradita Value.
            </p>
          </div>

          <div className="finexy-row-actions">
            <button
              type="button"
              className="finexy-row-btn"
              onClick={() => setModalType('schedule')}
            >
              Edit Jadwal
            </button>

            <button
              type="button"
              className="finexy-row-btn primary"
              disabled={submitting}
              onClick={handleTogglePeriod}
            >
              {isClosed ? 'Buka Kembali Tahap 1' : 'Tutup Tahap 1'}
            </button>
          </div>
        </div>

        <div className="finexy-detail-grid" style={{ marginBottom: 0 }}>
          <div className="finexy-detail-item">
            <span>Tahun Ajaran</span>
            <strong>{period?.tahun_ajaran || '-'}</strong>
          </div>
          <div className="finexy-detail-item">
            <span>Rentang Pendaftaran Tahap 1</span>
            <strong>
              {period?.tanggal_mulai || '-'} s/d {period?.tanggal_selesai || '-'}
            </strong>
          </div>
          <div className="finexy-detail-item">
            <span>Status Tahap 1</span>
            <strong>{isClosed ? 'Ditutup (Tahap 2 Aktif)' : 'Sedang Dibuka'}</strong>
          </div>
          <div className="finexy-detail-item">
            <span>Publikasi Hasil Akhir</span>
            <strong>
              {period?.is_final_published ? 'Sudah Diumumkan' : 'Belum Diumumkan'}
            </strong>
          </div>
        </div>
      </section>

      {/* PANEL 2: PERTANYAAN KUESIONER PRADITA VALUE */}
      <section className="finexy-panel finexy-table-panel">
        <div className="finexy-table-head">
          <div>
            <h2>
              {questionnaire
                ? `Kuesioner Aktif: ${questionnaire.head} (${questionnaire.year})`
                : 'Kuesioner Pradita Value'}
            </h2>
            <p>
              {questionnaire
                ? questionnaire.subhead || 'Daftar pertanyaan asesmen Pradita Value'
                : 'Belum ada template kuesioner aktif. Klik "Template Kuesioner Baru" untuk membuat.'}
            </p>
          </div>

          <div className="finexy-table-tools">
            <div className="finexy-mini-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Cari pertanyaan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {questionnaire && (
              <button
                type="button"
                className="finexy-stage-btn primary"
                onClick={() => setModalType('question')}
              >
                <Plus size={14} />
                <span>Tambah Pertanyaan</span>
              </button>
            )}
          </div>
        </div>

        <div className="finexy-table-wrap">
          <table className="finexy-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Aspek / Judul Pertanyaan</th>
                <th>Deskripsi Penilaian</th>
                <th>Tipe Skala</th>
                <th>Bobot</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="finexy-table-empty">
                    Memuat konten kuesioner...
                  </td>
                </tr>
              ) : filteredQuestions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="finexy-table-empty">
                    {questionnaire
                      ? 'Belum ada pertanyaan pada template kuesioner ini.'
                      : 'Belum ada template kuesioner aktif.'}
                  </td>
                </tr>
              ) : (
                filteredQuestions.map((q, index) => (
                  <tr key={q.quest_id || index}>
                    <td className="finexy-td-nim">#{index + 1}</td>
                    <td>
                      <strong>{q.head}</strong>
                    </td>
                    <td style={{ maxWidth: 360 }}>{q.subhead}</td>
                    <td>
                      <span className="finexy-status-pill neutral">
                        {q.answer_type || 'skala_1_5'}
                      </span>
                    </td>
                    <td className="finexy-td-score">{q.weight}</td>
                    <td>
                      <button
                        type="button"
                        className="finexy-row-btn"
                        onClick={() => {
                          setDetailItem(q)
                          setModalType('detail')
                        }}
                      >
                        <Eye size={13} />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* MODAL SCHEDULE */}
      {modalType === 'schedule' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <Calendar size={20} />
            </div>
            <h3>Edit Jadwal Periode Seleksi</h3>
            <p>Perubahan langsung tersimpan ke konfigurasi periode seleksi sistem.</p>

            <form onSubmit={handleSaveSchedule} className="finexy-schedule-form">
              <label>
                <span>Tahun Ajaran</span>
                <input
                  type="text"
                  required
                  value={scheduleForm.tahun_ajaran}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, tahun_ajaran: e.target.value }))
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
                      setScheduleForm((p) => ({ ...p, tanggal_mulai: e.target.value }))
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
                      setScheduleForm((p) => ({ ...p, tanggal_selesai: e.target.value }))
                    }
                  />
                </label>
              </div>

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
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TEMPLATE KUESIONER BARU */}
      {modalType === 'questionnaire' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <FileText size={20} />
            </div>
            <h3>Buat Template Kuesioner Pradita Value</h3>
            <p>Template baru otomatis menjadi template aktif untuk penilaian Tahap 2.</p>

            <form onSubmit={handleCreateTemplate} className="finexy-schedule-form">
              <label>
                <span>Tahun Ajaran</span>
                <input
                  type="text"
                  required
                  placeholder="2025/2026"
                  value={templateForm.year}
                  onChange={(e) =>
                    setTemplateForm((p) => ({ ...p, year: e.target.value }))
                  }
                />
              </label>

              <label>
                <span>Judul Kuesioner</span>
                <input
                  type="text"
                  required
                  value={templateForm.head}
                  onChange={(e) =>
                    setTemplateForm((p) => ({ ...p, head: e.target.value }))
                  }
                />
              </label>

              <label>
                <span>Sub-judul / Deskripsi</span>
                <textarea
                  rows={3}
                  value={templateForm.subhead}
                  onChange={(e) =>
                    setTemplateForm((p) => ({ ...p, subhead: e.target.value }))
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
                  {submitting ? 'Menyimpan...' : 'Aktifkan Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH PERTANYAAN */}
      {modalType === 'question' && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => !submitting && setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon green">
              <CheckCircle2 size={20} />
            </div>
            <h3>Tambah Pertanyaan Pradita Value</h3>
            <p>Tambahkan indikator penilaian baru ke template kuesioner aktif.</p>

            <form onSubmit={handleAddQuestion} className="finexy-schedule-form">
              <label>
                <span>Judul Aspek / Nilai</span>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Integritas & Etika Akademik"
                  value={questionForm.head}
                  onChange={(e) =>
                    setQuestionForm((p) => ({ ...p, head: e.target.value }))
                  }
                />
              </label>

              <label>
                <span>Deskripsi / Pertanyaan Penilaian</span>
                <textarea
                  rows={3}
                  required
                  placeholder="Jelaskan indikator perilaku yang dinilai (skala 1-5)"
                  value={questionForm.subhead}
                  onChange={(e) =>
                    setQuestionForm((p) => ({ ...p, subhead: e.target.value }))
                  }
                />
              </label>

              <label>
                <span>Bobot Nilai (Angka &gt; 0)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={questionForm.weight}
                  onChange={(e) =>
                    setQuestionForm((p) => ({ ...p, weight: e.target.value }))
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
                  {submitting ? 'Menyimpan...' : 'Tambah Pertanyaan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PERTANYAAN */}
      {modalType === 'detail' && detailItem && (
        <div
          className="finexy-modal-backdrop"
          onClick={() => setModalType(null)}
        >
          <div className="finexy-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="finexy-modal-icon burgundy">
              <ClipboardList size={20} />
            </div>
            <h3>{detailItem.head}</h3>
            <p>{detailItem.subhead}</p>

            <div className="finexy-detail-grid">
              <div className="finexy-detail-item">
                <span>Tipe Jawaban</span>
                <strong>{detailItem.answer_type || 'skala_1_5'}</strong>
              </div>
              <div className="finexy-detail-item">
                <span>Bobot</span>
                <strong>{detailItem.weight}</strong>
              </div>
            </div>

            <div className="finexy-modal-actions">
              <button
                type="button"
                className="finexy-btn-solid"
                onClick={() => setModalType(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  )
}

export default KelolaKonten
