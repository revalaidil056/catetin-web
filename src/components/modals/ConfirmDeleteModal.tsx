import React from 'react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'

export default function ConfirmDeleteModal({
  open,
  onClose,
  onConfirm,
  title
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
}) {
  return (
    <Modal open={open} onClose={onClose} title="Hapus Permanen">
      <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-5">{title}</p>
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          Hapus
        </Button>
      </div>
    </Modal>
  )
}
