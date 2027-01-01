import React from 'react'

export default function VideoPreviewPiP({
  src,
  videoRef
}: {
  src: string | null
  videoRef?: React.RefObject<HTMLVideoElement>
}) {
  if (!src) return null
  return (
    <video
      ref={videoRef}
      src={src}
      width={256}
      height={144}
      aria-label="Pratinjau video rekaman"
      className="fixed bottom-28 right-4 w-56 sm:w-64 aspect-video object-contain bg-black rounded-xl border border-[var(--border-strong)] z-30"
      style={{ boxShadow: 'var(--overlay-shadow)' }}
      muted={false}
    />
  )
}
