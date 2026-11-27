import { createContext, useContext } from 'react'
import { api } from '../api.js'

export const PortalContext = createContext(null)
export const usePortal = () => useContext(PortalContext)

export function mapPortal(data) {
  const { user, submission: sub, documents: docs, master, score, rank, stage1_rank, final_rank, reviewers, lecturers, period, finalists, finalistsByCohort } = data
  const hasMasterIpk = master?.ipk !== undefined && master?.ipk !== null
  const hasMasterSkpi = master?.skpi !== undefined && master?.skpi !== null
  const docIpkNum = Number(docs.ipk?.ipk_nilai ?? 0)
  const docSkpiNum = Number(docs.skpi?.skpi_nilai ?? 0)
  const ipkVerified = hasMasterIpk || (Boolean(docs.ipk) && docIpkNum > 0)
  const skpiVerified = hasMasterSkpi || (Boolean(docs.skpi) && docSkpiNum > 0)

  const student = { name: user.name, nim: user.induk, email: user.email, angkatan: user.year,
    picture: user.picture_url || null,
    ipk: ipkVerified ? (docs.ipk?.ipk_nilai ?? master?.ipk ?? '-') : '-',
    skpi: skpiVerified ? (docs.skpi?.skpi_nilai ?? master?.skpi ?? '-') : '-' }
  const formData = sub?.form_data ? JSON.parse(sub.form_data) : {}
  const files = { prestasi: null, organisasi: null, bahasa: null }
  const statuses = { diterima: 'verified', valid: 'verified', verified: 'verified', revisi: 'revision', ditolak: 'rejected', pending: 'checking' }
  const verificationStatus = { ipk: ipkVerified ? 'verified' : 'checking', skpi: skpiVerified ? 'verified' : 'checking' }
  for (const [key, prefix, field] of [['prestasi','pres','hasPrestasi'], ['organisasi','org','hasOrganisasi'], ['bahasa','bah','hasBahasa']]) {
    verificationStatus[key] = docs[key] ? statuses[docs[key][`${prefix}_status`]] || 'checking' : 'not-submitted'
    formData[field] ??= docs[key] ? 'ya' : ''
    if (docs[key]) files[key] = { name: docs[key][`${prefix}_file`], size: 0, url: `/api/portal/document/${key}` }
  }
  const reviewStatus = row => row?.status === 'submitted' ? 'completed' : 'waiting'
  const peers = [1, 2, 3].filter(i => sub?.[`peer_reviewer_${i}`]).map(i => {
    const email = sub[`peer_reviewer_${i}`]
    const row = reviewers.find(r => r.reviewer === email && r.role === 'sejawat')
    return { id: i, email, invitationStatus: row ? 'ready' : 'waiting', reviewStatus: reviewStatus(row) }
  })
  const lecturer = index => {
    const person = lecturers[index]
    const row = reviewers.find(r => r.reviewer === person?.email && r.role === 'dosen')
    return { id: person?.user_id, name: person?.name, status: person ? 'ready' : 'waiting', reviewStatus: reviewStatus(row) }
  }
  const completed = reviewers.filter(r => r.status === 'submitted').length
  const tahap1Score = score ? Number(score.ipk_result || 0) + Number(score.skpi_result || 0) + Number(score.pres_result || 0) + Number(score.org_result || 0) + Number(score.bah_result || 0) : null
  const hasPv = score?.pv_result != null
  const pvResultScore = hasPv ? Number(score.pv_result) : null
  const finalTotalScore = hasPv ? Number(score.total_score || (tahap1Score + pvResultScore)) : null
  const stage1Rank = stage1_rank ?? rank ?? null
  const finalRank = final_rank ?? null
  const isFinalPublished = Boolean(period?.is_final_published)

  const selectionData = {
    student,
    status: isFinalPublished ? 'final_announced' : hasPv ? 'pradita_completed' : completed >= 5 ? 'pradita_completed' : peers.length < 3 ? 'need_peers' : reviewers.length ? 'pradita_in_progress' : 'waiting_lecturer',
    tahap1: { rank: stage1Rank, score: tahap1Score,
      prestasi: { submitted: !!docs.prestasi, name: formData.namaPrestasi || docs.prestasi?.pres_cat, level: formData.tingkatPrestasi, verificationStatus: verificationStatus.prestasi },
      organisasi: { submitted: !!docs.organisasi, name: formData.namaOrganisasi || docs.organisasi?.org_cat, level: formData.tingkatOrganisasi, position: formData.jabatan, verificationStatus: verificationStatus.organisasi },
      bahasaAsing: { submitted: !!docs.bahasa, language: formData.bahasa, certificate: formData.tingkatSertifikat, score: formData.skor, verificationStatus: verificationStatus.bahasa } },
    reviewers: { peers, kaprodi: lecturer(0), lecturer: lecturer(1), progress: { completed, total: 5 } },
    praditaValue: { score: pvResultScore == null ? null : pvResultScore / 0.15 },
    finalResult: { announced: isFinalPublished, rank: finalRank, tahap1Score, praditaValueScore: pvResultScore, finalScore: finalTotalScore },
    finalists: Array.isArray(finalists) ? finalists : [],
    finalistsByCohort: finalistsByCohort || {},
  }
  return { ...data, student, verificationStatus, selectionData,
    registrationData: { student, formData, files, submittedAt: sub?.submitted_at ? sub.submitted_at.replace(' ', 'T') + 'Z' : null },
    rankingResult: { rank: stage1Rank, finalRank, tahap1Score },
  }
}

const uploadedFiles = new WeakMap()

export async function saveApplication(registrationData, submit = false) {
  const { formData, files = {} } = registrationData
  const categoryLabels = { prestasi: 'Prestasi', organisasi: 'Organisasi', bahasa: 'Bahasa Asing' }
  const organizationLevel = {
    internasional: 'internasional', nasional: 'nasional', lokal: 'lokal',
    provinsi: 'lokal', 'kabupaten-kota': 'lokal', kecamatan: 'lokal', kampus: 'lokal', sekolah: 'lokal',
  }
  const organizationRole = {
    ketua: 'ketua', wakil: 'wakil', 'wakil-ketua': 'wakil',
    anggota_aktif: 'anggota_aktif', anggota: 'anggota_aktif', sekretaris: 'anggota_aktif',
    bendahara: 'anggota_aktif', 'koordinator-divisi': 'anggota_aktif', koordinator: 'anggota_aktif',
  }
  const normalizedOrganizationCategory = `${organizationLevel[formData.tingkatOrganisasi] || ''}_${organizationRole[formData.jabatan] || ''}`
  const categories = [
    ['prestasi', 'pres', formData.hasPrestasi, formData.tingkatPrestasi],
    ['organisasi', 'org', formData.hasOrganisasi, normalizedOrganizationCategory],
    ['bahasa', 'bah', formData.hasBahasa, formData.tingkatSertifikat],
  ]

  // Validasi file sebelum menyentuh server
  for (const [key, , enabled] of categories) {
    if (enabled === 'ya' && files[key] instanceof File) {
      if (files[key].size > 2 * 1024 * 1024) {
        throw new Error(`Ukuran dokumen ${categoryLabels[key]} melebihi batas 2 MB.`)
      }
    }
  }

  let snapshot = (await api('portal')).data
  if (!snapshot.submission) {
    await api('pengajuan', { method: 'POST' })
    snapshot = (await api('portal')).data
  }

  for (const [key, , enabled] of categories) {
    if (enabled !== 'ya' && snapshot.documents[key] && snapshot.submission.status !== 'draft') {
      throw new Error(`Dokumen ${categoryLabels[key]} sudah dikirim dan tidak dapat dihapus.`)
    }
    if (submit && enabled === 'ya' && !(files[key] instanceof File) && !snapshot.documents[key]) {
      throw new Error(`Unggah dokumen ${categoryLabels[key]} sebelum mengirim.`)
    }
  }

  const rawTx =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
  const txId = rawTx.replace(/[^a-zA-Z0-9_-]/g, '')

  // Tahap 1: stage seluruh dokumen baru tanpa menimpa dokumen/DB lama;
  // tunggu Promise.allSettled agar seluruh upload selesai sebelum rollback.
  const deleteCategories = []
  const stagedCategories = []
  const stagedFileEntries = []
  const uploadOps = []
  for (const [key, prefix, enabled, category] of categories) {
    if (enabled !== 'ya') {
      if (snapshot.documents[key] && snapshot.submission.status === 'draft') {
        deleteCategories.push(key)
      }
      continue
    }
    if (files[key] instanceof File) {
      const uploadKey = `${snapshot.submission.sub_id}:${key}:${category}`
      if (uploadedFiles.get(files[key]) === uploadKey && snapshot.documents[key]) continue
      const body = new FormData()
      body.append('tx_id', txId)
      body.append(`${prefix}_cat`, category)
      body.append(`${prefix}_file`, files[key])
      stagedCategories.push(key)
      stagedFileEntries.push([files[key], uploadKey])
      uploadOps.push(
        api(`pengajuan/stage/${key}`, { method: 'POST', body }).catch((err) => {
          throw new Error(`Gagal mengunggah dokumen ${categoryLabels[key]}: ${err.message}`)
        })
      )
    }
  }

  if (uploadOps.length > 0) {
    const results = await Promise.allSettled(uploadOps)
    const failed = results.find((r) => r.status === 'rejected')
    if (failed) {
      await Promise.allSettled([api(`pengajuan/stage/${txId}`, { method: 'DELETE' })])
      throw failed.reason instanceof Error ? failed.reason : new Error(String(failed.reason))
    }
  }

  const isDraft = snapshot.submission?.status === 'draft'
  const hasRevisi =
    Boolean(snapshot.submission?.rejection_notes) ||
    Object.values(snapshot.documents || {}).some(
      (d) =>
        d &&
        (d.pres_status === 'revisi' ||
          d.org_status === 'revisi' ||
          d.bah_status === 'revisi')
    )
  const shouldSubmit = Boolean(submit && (isDraft || hasRevisi))

  // Tahap 2: commit perubahan dokumen, formData, dan submit secara transaksional di backend;
  // file lama baru dihapus di server setelah transaksi DB berhasil.
  try {
    await api('pengajuan/commit', {
      method: 'POST',
      body: {
        tx_id: txId,
        form_data: formData,
        delete_categories: deleteCategories,
        staged_categories: stagedCategories,
        submit: shouldSubmit,
      },
    })
  } catch (commitErr) {
    if (stagedCategories.length > 0) {
      await Promise.allSettled([api(`pengajuan/stage/${txId}`, { method: 'DELETE' })])
    }
    throw commitErr
  }

  for (const [file, uploadKey] of stagedFileEntries) {
    uploadedFiles.set(file, uploadKey)
  }
}

const REG_DRAFT_KEY = 'siprestasi_reg_meta'
let registrationDraft = null
export const setRegistrationDraft = (value) => {
  registrationDraft = value
  try {
    if (!value) {
      sessionStorage.removeItem(REG_DRAFT_KEY)
    } else {
      // Jangan pernah menyimpan password mentah di storage browser
      const { password: _pwd, ...safeMeta } = value
      sessionStorage.setItem(REG_DRAFT_KEY, JSON.stringify(safeMeta))
    }
  } catch {
    // ignore storage quota/privacy mode
  }
}
export const getRegistrationDraft = () => {
  if (registrationDraft) return registrationDraft
  try {
    const raw = sessionStorage.getItem(REG_DRAFT_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
