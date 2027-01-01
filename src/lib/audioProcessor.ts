const TARGET_RATE = 16000

export class AudioProcessError extends Error {}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer()
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
  try {
    const buf = await ctx.decodeAudioData(arrayBuffer.slice(0))
    return buf
  } catch (e) {
    throw new AudioProcessError(
      'Format audio/video tidak dapat dibaca browser. Konversikan ke MP3/MP4 (H.264) atau WAV lalu coba lagi.'
    )
  } finally {
    try { await ctx.close() } catch {}
  }
}

export async function processToMono16k(buffer: AudioBuffer): Promise<AudioBuffer> {
  const duration = buffer.duration
  const offline = new OfflineAudioContext(1, Math.ceil(duration * TARGET_RATE), TARGET_RATE)
  const source = offline.createBufferSource()
  source.buffer = buffer

  const highpass = offline.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 80

  const lowpass = offline.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 8000

  // normalize via gain computed from peak
  let peak = 0
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c)
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i])
      if (v > peak) peak = v
    }
  }
  const gainNode = offline.createGain()
  const gain = peak > 0 ? Math.min(4, 0.95 / peak) : 1
  gainNode.gain.value = gain

  source.connect(highpass)
  highpass.connect(lowpass)
  lowpass.connect(gainNode)
  gainNode.connect(offline.destination)
  source.start(0)
  const rendered = await offline.startRendering()
  return rendered
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = 1
  const sampleRate = buffer.sampleRate
  const samples = buffer.getChannelData(0)
  const numSamples = samples.length
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const byteRate = sampleRate * blockAlign
  const dataSize = numSamples * bytesPerSample
  const bufferSize = 44 + dataSize
  const ab = new ArrayBuffer(bufferSize)
  const view = new DataView(ab)
  let off = 0
  const writeStr = (s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(off++, s.charCodeAt(i)) }
  writeStr('RIFF'); view.setUint32(off, 36 + dataSize, true); off += 4
  writeStr('WAVE'); writeStr('fmt '); view.setUint32(off, 16, true); off += 4
  view.setUint16(off, 1, true); off += 2 // PCM
  view.setUint16(off, numChannels, true); off += 2
  view.setUint32(off, sampleRate, true); off += 4
  view.setUint32(off, byteRate, true); off += 4
  view.setUint16(off, blockAlign, true); off += 2
  view.setUint16(off, 16, true); off += 2
  writeStr('data'); view.setUint32(off, dataSize, true); off += 4
  for (let i = 0; i < numSamples; i++) {
    let v = samples[i]
    v = Math.max(-1, Math.min(1, v))
    view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true)
    off += 2
  }
  return new Blob([ab], { type: 'audio/wav' })
}

export interface AudioChunk {
  blob: Blob
  startMs: number
  endMs: number
  index: number
  total: number
}

export async function chunkAudio(buffer: AudioBuffer, chunkSeconds = 115): Promise<AudioChunk[]> {
  const totalMs = buffer.duration * 1000
  const chunkMs = chunkSeconds * 1000
  const chunks: AudioChunk[] = []
  const total = Math.ceil(totalMs / chunkMs)
  for (let i = 0; i < total; i++) {
    const startMs = i * chunkMs
    const endMs = Math.min(totalMs, (i + 1) * chunkMs)
    const startSample = Math.floor((startMs / 1000) * buffer.sampleRate)
    const endSample = Math.floor((endMs / 1000) * buffer.sampleRate)
    const length = endSample - startSample
    const ctx = new OfflineAudioContext(1, length, buffer.sampleRate)
    const newBuf = ctx.createBuffer(1, length, buffer.sampleRate)
    const src = buffer.getChannelData(0)
    const dst = newBuf.getChannelData(0)
    for (let j = 0; j < length; j++) dst[j] = src[startSample + j] ?? 0
    const blob = encodeWav(newBuf)
    chunks.push({ blob, startMs, endMs, index: i, total })
  }
  return chunks
}

export async function sliceAudioSnippet(buffer: AudioBuffer, startMs: number, endMs: number, padMs = 2000): Promise<Blob> {
  const s = Math.max(0, startMs - padMs)
  const e = Math.min(buffer.duration * 1000, endMs + padMs)
  const startSample = Math.floor((s / 1000) * buffer.sampleRate)
  const endSample = Math.floor((e / 1000) * buffer.sampleRate)
  const length = Math.max(1, endSample - startSample)
  const newBuf = new AudioBuffer({ length, sampleRate: buffer.sampleRate, numberOfChannels: 1 })
  const src = buffer.getChannelData(0)
  const dst = newBuf.getChannelData(0)
  for (let j = 0; j < length; j++) dst[j] = src[startSample + j] ?? 0
  return encodeWav(newBuf)
}

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || /\.(mp4|mov|mkv|webm)$/i.test(file.name)
}
