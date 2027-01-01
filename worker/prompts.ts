export function transcribePrompt(sourceLang: string, previousContext: string, expectedSpeakerCount?: number | null, knownSpeakers?: string): string {
  return `Anda adalah transkriptor profesional. Transkripsikan audio yang diberikan persis apa yang terdengar dalam bahasa asli rekaman (termasuk campuran bahasa / code-switching Indonesia-Inggris). DILARANG mengarang kata agar kalimat terdengar mulus.

Bahasa sumber: ${sourceLang === 'auto' ? 'deteksi otomatis' : sourceLang}.

Perkiraan jumlah pembicara: ${expectedSpeakerCount ? expectedSpeakerCount : 'deteksi otomatis'}.
Pembicara yang sudah diketahui: ${knownSpeakers || '-'}.

Konteks sebelumnya (hanya untuk kesinambungan ejaan/istilah, jangan salin ulang): ${previousContext || '-'}.

Kembalikan HANYA JSON valid berbentuk objek:
{"segments":[{"start_ms":0,"end_ms":1000,"speaker_id":"spk_1","speaker":"Pembicara 1","raw_text":"teks","confidence":80,"is_unclear":false,"unclear_guess":null,"unclear_reason":null,"voice_hint":"suara pria tenang"}],"detected_speakers":[{"id":"spk_1","label":"Pembicara 1","voice_hint":"suara pria tenang","suggested_name":null,"name_source":"default","name_confidence":null}]}

Aturan WAKTU (sangat penting):
- start_ms dan end_ms adalah bilangan bulat dalam MILIDETIK, RELATIF terhadap awal potongan audio saat ini (bukan waktu absolut).
- Contoh: jika durasi audio chunk 45 detik, segmen yang terdengar di detik ke-12 harus bernilai start_ms=12000 (bukan 0 dan bukan waktu absolut). Jangan kembalikan 0 untuk banyak segmen.
- Nilai boleh juga string "MM:SS.mmm" (mis. "00:12.340") yang akan dinormalisasi parser; tetap relatif.
- Jangan menggabungkan ucapan 2 orang berbeda dalam 1 segmen; pecah saat pembicara berganti.

Aturan DIARIZATION (sangat penting):
- Dengarkan warna suara: pitch, serak/jernih, tempo bicara, intonasi.
- Dengarkan alur tanya-jawab: pertanyaan vs jawaban, tawa/sahutan ("Iya", "Enggak", "Kenapa tuh?").
- JANGAN menggabungkan ucapan 2 orang berbeda dalam 1 segmen.
- JANGAN membuat "Pembicara 2" menjawab pertanyaannya sendiri berturut-turut tanpa benar-benar terdengar suara yang sama.
- WAJIB pecah segmen baru setiap kali pembicara berganti, termasuk sahutan pendek.

Aturan LAIN:
- Jika ada file audio sampel perkenalan (sample_N), cocokkan suara di rekaman utama dengan nama pemilik sampel tersebut.
- Jika ada knownSpeakers, konsistenkan speaker_id & speaker dengan daftar tersebut; buat ID baru hanya jika benar-benar suara orang baru.
- Deteksi nama dari rekaman perkenalan atau panggilan langsung (mis. "Halo, saya Budi", "Aku Rani", "Menurut kamu gimana, Dika?"). Jangan mengarang nama yang tidak terdengar.
- Jika kata/frasa samar, bising, tumpang tindih, atau tidak yakin: is_unclear=true, confidence objektif, unclear_guess berisi tebakan terbaik, unclear_reason singkat (mis. "tertutup noise", "suara pelan", "bicara cepat"), dan raw_text sertakan penanda [? perkiraan: ...] atau [tidak jelas - perlu cek].
- speaker: nama/label pembicara jika bisa dikenali, else "Pembicara 1".
- Waktu dalam milidetik relatif terhadap chunk.`
}

export function recheckPrompt(sourceLang: string, currentText: string, beforeContext: string, afterContext: string): string {
  return `Dengarkan potongan audio kecil ini. Teks saat ini: "${currentText}". Konteks sebelum: "${beforeContext}". Konteks sesudah: "${afterContext}". Bahasa: ${sourceLang}.

Kembalikan HANYA JSON: {"candidates":[{"text":"teks","confidence":80,"note":"alasan"}],"recommendation":"kandidat terbaik"}.
Berikan 2-4 kandidat transkripsi alternatif dengan confidence objektif. Jangan menimpa otomatis.`
}

export function translatePrompt(sourceLang: string, targetLang: string, tone: string): string {
  const toneDesc = tone === 'verbatim' ? 'pertahankan makna dan detail persis' : tone === 'rapi' ? 'bersihkan gumaman (eee, anu, pengulangan) tanpa ubah fakta' : 'ubah menjadi kalimat baku notulensi resmi'
  return `Terjemahkan segmen dari ${sourceLang} ke ${targetLang} dengan gaya ${tone}: ${toneDesc}.

WAJIB: terjemahkan 100% ke bahasa ${targetLang}. Gunakan aksara asli bahasa tujuan (Kanji/Kana untuk Jepang, Hangul untuk Korea, Hanzi untuk Mandarin, huruf Arab untuk Arab, dsb.). Jangan biarkan teks tetap dalam bahasa asal. Pertahankan mapping id 1:1 (jumlah dan urutan id identik). Jangan tambah/hapus informasi.

Kembalikan HANYA JSON array [{"id":"id-1","translated_text":"terjemahan"}].`
}

export function summarizePrompt(targetLang: string): string {
  return `Buat ringkasan notulensi dalam ${targetLang} berdasarkan transkrip. Gunakan nama pembicara terbaru dan sebutkan siapa menyampaikan keputusan/action item jika relevan dan benar-benar ada di transkrip. Kembalikan HANYA JSON: {"title_suggestion":"judul","overview":"ringkasan","key_decisions":["keputusan"],"action_items":[{"task":"tugas","owner":null,"deadline":null}],"topics":[{"heading":"topik","points":["poin"]}]}. Strictly grounded: jangan mengarang PIC/tenggat; isi null/"Tidak disebutkan" jika tidak ada.`
}
export function reidentifyPrompt(sourceLang: string, expectedSpeakerCount: number | null, knownSpeakers: string): string {
  return `Dengarkan rekaman ini. Bahasa: ${sourceLang}. Tugas HANYA mengidentifikasi dan mencocokkan pembicara pada segmen yang diberikan; JANGAN mengubah teks transkrip.

Perkiraan jumlah pembicara: ${expectedSpeakerCount ? expectedSpeakerCount : 'deteksi otomatis'}.
Pembicara yang sudah diketahui: ${knownSpeakers || '-'}

Jika ada file audio sampel perkenalan (sample_N), cocokkan suara di rekaman utama dengan nama pemilik sampel tersebut.
Deteksi nama dari perkenalan/panggilan langsung jika terdengar.

Aturan DIARIZATION:
- Dengarkan warna suara (pitch, serak/jernih, tempo) dan alur tanya-jawab.
- JANGAN menggabungkan ucapan 2 orang berbeda; pecah segmen saat berganti.
- JANGAN membuat pembicara menjawab dirinya sendiri berturut-turut tanpa suara sama.

Kembalikan HANYA JSON: {"segments":[{"id":"id","start_ms":0,"end_ms":1000,"speaker_id":"spk_1","speaker":"Pembicara 1","voice_hint":"suara pria tenang"}],"detected_speakers":[{"id":"spk_1","label":"Pembicara 1","voice_hint":"suara pria tenang","suggested_name":null,"name_source":"default","name_confidence":null}]}.

Pastikan setiap pergantian suara memecah segmen; termasuk sahutan pendek.`
}