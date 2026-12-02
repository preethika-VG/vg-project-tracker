import { formatHours } from '@/lib/format'
import { usagePercent } from '@/lib/report-metrics'

type Tone = 'neutral' | 'warning' | 'danger'

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'text-slate-900',
  warning: 'text-amber-800',
  danger: 'text-red-700',
}

export function StatCard({
  label,
  value,
  note,
  tone = 'neutral',
}: {
  label: string
  value: number
  note: string
  tone?: Tone
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${value > 0 ? TONE_CLASSES[tone] : 'text-slate-900'}`}>
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-600">{note}</p>
    </div>
  )
}

/** A labelled count with a bar showing its share of a total. */
export function BreakdownRow({
  label,
  count,
  total,
  note,
}: {
  label: string
  count: number
  total: number
  note?: string
}) {
  const percent = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <li className="flex items-center gap-3 text-sm">
      <span className="w-28 shrink-0 text-slate-700">{label}</span>
      <div
        role="progressbar"
        aria-label={`${label}: ${count} of ${total}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 min-w-16 flex-1 overflow-hidden rounded-full bg-slate-200"
      >
        <div className="h-full bg-blue-700" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-10 shrink-0 text-right font-medium text-slate-900">{count}</span>
      {note && <span className="hidden text-xs text-slate-600 sm:inline">{note}</span>}
    </li>
  )
}

/** Time spent against the estimate. Shows "No estimate" instead of a percentage when the estimate is zero. */
export function HoursBar({
  spent,
  estimated,
  label,
}: {
  spent: number
  estimated: number
  label: string
}) {
  const percent = usagePercent(spent, estimated)

  if (percent === null) {
    return (
      <p className="text-xs text-slate-600">
        {formatHours(spent)} h spent, no estimate set
      </p>
    )
  }

  const over = percent > 100
  return (
    <div className="flex items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(percent, 100)}
        className="h-2 w-24 overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className={`h-full ${over ? 'bg-red-700' : 'bg-blue-700'}`}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
      </div>
      <span className={`text-xs ${over ? 'font-semibold text-red-700' : 'text-slate-700'}`}>
        {percent}%{over && ' (over estimate)'}
      </span>
    </div>
  )
}
