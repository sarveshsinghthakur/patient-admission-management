import { useEffect, useRef } from 'react'

export default function ConfirmDialog({ patient, submitting, onConfirm, onClose }) {
  const cancelRef = useRef(null)

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="dialog dialog--narrow"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onKeyDown={handleKeyDown}
      >
        <h2 id="confirm-title">Delete this patient?</h2>
        <p id="confirm-body" className="dialog__body">
          {patient.name}’s record leaves the register for good. This cannot be undone.
        </p>
        <div className="form__actions">
          <button type="button" className="btn btn--quiet" onClick={onClose} ref={cancelRef}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--ink"
            onClick={onConfirm}
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}
