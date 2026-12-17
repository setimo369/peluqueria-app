import type { AppointmentStatus } from '../lib/types'

const LABELS: Record<AppointmentStatus, { text: string; cls: string }> = {
  pending: { text: 'Pendiente de confirmar', cls: 'bg-amber-500/15 text-amber-500' },
  confirmed: { text: 'Confirmada', cls: 'bg-green-500/15 text-green-500' },
  completed: { text: 'Completada', cls: 'bg-slate-500/15 text-muted' },
  cancelled: { text: 'Cancelada', cls: 'bg-red-500/15 text-red-500' },
  no_show: { text: 'No asistió', cls: 'bg-red-500/15 text-red-500' },
}

export default function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { text, cls } = LABELS[status]
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>{text}</span>
}
