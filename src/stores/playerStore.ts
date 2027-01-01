import { create } from 'zustand'

interface PlayerState {
  currentTimeMs: number
  activeSegmentId: string | null
  isPlaying: boolean
  playbackRate: number
  loopRange: { startMs: number; endMs: number } | null
  autoScroll: boolean
  setCurrentTimeMs: (ms: number) => void
  setActiveSegmentId: (id: string | null) => void
  setIsPlaying: (v: boolean) => void
  setPlaybackRate: (r: number) => void
  setLoopRange: (r: { startMs: number; endMs: number } | null) => void
  setAutoScroll: (v: boolean) => void
}

export const usePlayerStore = create<PlayerState>((set) => ({
  currentTimeMs: 0,
  activeSegmentId: null,
  isPlaying: false,
  playbackRate: 1,
  loopRange: null,
  autoScroll: true,
  setCurrentTimeMs: (ms) => set({ currentTimeMs: ms }),
  setActiveSegmentId: (id) => set({ activeSegmentId: id }),
  setIsPlaying: (v) => set({ isPlaying: v }),
  setPlaybackRate: (r) => set({ playbackRate: r }),
  setLoopRange: (r) => set({ loopRange: r }),
  setAutoScroll: (v) => set({ autoScroll: v })
}))
