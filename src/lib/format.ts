export function formatDate(value: string | null): string {
  if (!value) return '--'
  // Dates are plain calendar dates, so format in UTC to avoid a one-day shift.
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatHours(value: number): string {
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })
}
