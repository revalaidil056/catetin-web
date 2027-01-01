import { useRef, useState, useCallback } from 'react'

export function useRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [level, setLevel] = useState(0)
  const [blob, setBlob] = useState<Blob | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    streamRef.current = stream
    const mr = new MediaRecorder(stream)
    chunksRef.current = []
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
    mr.onstop = () => {
      const b = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' })
      setBlob(b)
      stream.getTracks().forEach((t) => t.stop())
    }
    mediaRecorderRef.current = mr
    mr.start(250)
    setIsRecording(true)
    setElapsedMs(0)
    const startTs = Date.now()
    timerRef.current = window.setInterval(() => setElapsedMs(Date.now() - startTs), 200)

    // level
    const ctx = new AudioContext()
    audioCtxRef.current = ctx
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    src.connect(analyser)
    analyserRef.current = analyser
    const data = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      analyser.getByteFrequencyData(data)
      let sum = 0
      for (let i = 0; i < data.length; i++) sum += data[i]
      setLevel(sum / data.length / 255)
      rafRef.current = requestAnimationFrame(tick)
    }
    tick()
  }, [])

  const stop = useCallback(() => {
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
    if (timerRef.current) clearInterval(timerRef.current)
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    try { audioCtxRef.current?.close() } catch {}
  }, [])

  const reset = useCallback(() => {
    setBlob(null)
    setElapsedMs(0)
    setLevel(0)
  }, [])

  return { isRecording, elapsedMs, level, blob, start, stop, reset }
}
