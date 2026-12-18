import { useState, type ChangeEvent, type ReactNode } from 'react'
import { adminError, uploadImage } from './adminApi'

export const inputCls =
  'w-full rounded-brand border border-line bg-bg px-3 py-2 text-ink placeholder:text-muted focus:border-primary focus:outline-none'
export const btnPrimary =
  'rounded-brand bg-primary px-4 py-2 font-semibold text-primary-ink disabled:opacity-50'
export const btnGhost = 'rounded-brand border border-line px-4 py-2 font-semibold disabled:opacity-50'
export const btnDanger =
  'rounded-brand border border-red-500/60 px-4 py-2 font-semibold text-red-500 disabled:opacity-50'

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 accent-[rgb(var(--c-primary))]"
      />
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  )
}

export function Notice({ kind, children }: { kind: 'error' | 'ok' | 'info'; children: ReactNode }) {
  const cls =
    kind === 'error'
      ? 'border-red-500/40 bg-red-500/10 text-red-500'
      : kind === 'ok'
        ? 'border-green-500/40 bg-green-500/10 text-green-500'
        : 'border-line bg-surface text-muted'
  return <p className={`mb-4 rounded-brand border p-3 text-sm ${cls}`}>{children}</p>
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-brand border border-line bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="text-2xl text-muted">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function ImageField({
  value,
  folder,
  onChange,
}: {
  value: string | null
  folder: string
  onChange: (url: string | null) => void
}) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setErr(null)
    try {
      onChange(await uploadImage(file, folder))
    } catch (ex) {
      setErr(adminError(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-center gap-4">
      {value ? (
        <img src={value} alt="Foto" className="h-20 w-20 rounded-brand object-cover" />
      ) : (
        <div className="flex h-20 w-20 items-center justify-center rounded-brand border border-dashed border-line text-xs text-muted">
          Sin foto
        </div>
      )}
      <div className="space-y-2">
        <label className={`${btnGhost} inline-block cursor-pointer text-sm`}>
          {busy ? 'Subiendo…' : value ? 'Cambiar foto' : 'Subir foto'}
          <input type="file" accept="image/*" className="hidden" onChange={pick} disabled={busy} />
        </label>
        {value && (
          <button type="button" onClick={() => onChange(null)} className="block text-sm text-red-500 underline">
            Quitar
          </button>
        )}
        {err && <p className="text-xs text-red-500">{err}</p>}
      </div>
    </div>
  )
}
