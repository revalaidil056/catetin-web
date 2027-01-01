import type { Meeting, Segment } from '../types'
import { db } from './db'

const segs: Segment[] = [
  { id: 's1', start_ms: 0, end_ms: 4200, speaker: 'Budi', speakerId: 'spk_1', raw_text: 'Selamat pagi semuanya, rapat koordinasi dimulai.', confidence: 96, is_unclear: false, verified: true },
  { id: 's2', start_ms: 4200, end_ms: 9100, speaker: 'Sari', speakerId: 'spk_2', raw_text: 'Terima kasih Budi. Agenda hari ini: evaluasi sprint dan rencana rilis.', confidence: 94, is_unclear: false, verified: true },
  { id: 's3', start_ms: 9100, end_ms: 15000, speaker: 'Budi', speakerId: 'spk_1', raw_text: 'Tim backend selesai migrasi database, tapi ada [? perkiraan: bottleneck] di query laporan.', confidence: 58, is_unclear: true, unclear_guess: 'bottleneck', unclear_reason: 'suara pelan' },
  { id: 's4', start_ms: 15000, end_ms: 21500, speaker: 'Andi', speakerId: 'spk_3', raw_text: 'Saya usulkan kita tambah indeks pada tabel transaksi.', confidence: 90, is_unclear: false },
  { id: 's5', start_ms: 21500, end_ms: 28000, speaker: 'Sari', speakerId: 'spk_2', raw_text: 'Deadline rilis tetap Jumat, jadi [tidak jelas - perlu cek].', confidence: 42, is_unclear: true, unclear_guess: 'perlu konfirmasi', unclear_reason: 'bicara cepat' },
  { id: 's6', start_ms: 28000, end_ms: 34000, speaker: 'Budi', speakerId: 'spk_1', raw_text: 'Oke, Andi tangani indeks, Sari siapkan release notes.', confidence: 92, is_unclear: false },
  { id: 's7', start_ms: 34000, end_ms: 40000, speaker: 'Andi', speakerId: 'spk_3', raw_text: 'Siap, akan saya selesaikan sebelum Kamis sore.', confidence: 95, is_unclear: false, verified: true }
]

export function createDemoMeeting(): Meeting {
  return {
    id: 'demo-' + Date.now(),
    title: 'Rapat Koordinasi Sprint (Contoh)',
    createdAt: Date.now(),
    durationMs: 40000,
    sourceLang: 'id',
    targetLang: 'Inggris',
    tone: 'rapi',
    segments: segs.map((s) => ({ ...s })),
    speakers: [
      { id: 'spk_1', label: 'Pembicara 1', color: '#2563EB', suggestedName: 'Budi', nameSource: 'intro_audio', nameConfidence: 92 },
      { id: 'spk_2', label: 'Sari', color: '#0F766E', nameSource: 'manual' },
      { id: 'spk_3', label: 'Pembicara 3', color: '#B45309', suggestedName: 'Andi', nameSource: 'transcript_intro', nameConfidence: 85 }
    ],
    translations: {
      'inggris|rapi': {
        s1: 'Good morning everyone, the coordination meeting begins.',
        s2: 'Thank you Budi. Today agenda: sprint review and release plan.',
        s3: 'Backend team finished database migration, but there is a bottleneck in report queries.',
        s4: 'I propose adding an index on the transaction table.',
        s5: 'Release deadline stays Friday, so [unclear - needs check].',
        s6: 'Okay, Andi handles the index, Sari prepares release notes.',
        s7: 'Ready, I will finish before Thursday afternoon.'
      }
    },
    summary: {
      title_suggestion: 'Rapat Koordinasi Sprint',
      overview: 'Tim membahas evaluasi sprint, migrasi database, dan rencana rilis Jumat.',
      key_decisions: ['Deadline rilis tetap Jumat', 'Andi menambahkan indeks tabel transaksi'],
      action_items: [
        { task: 'Tambah indeks tabel transaksi', owner: 'Andi', deadline: 'Kamis sore' },
        { task: 'Siapkan release notes', owner: 'Sari', deadline: 'Jumat' }
      ],
      topics: [
        { heading: 'Evaluasi Sprint', points: ['Migrasi database selesai', 'Bottleneck query laporan'] },
        { heading: 'Rencana Rilis', points: ['Deadline Jumat', 'Release notes oleh Sari'] }
      ]
    }
  }
}

export async function loadDemoMeeting(): Promise<Meeting> {
  const m = createDemoMeeting()
  await db.meetings.put(m)
  return m
}
