export const scoreTypes = ['GPA', 'CGPA', 'Percentage']

// Keep legacy free-form dates readable until the user edits a date field.
export function educationDates(item) {
  if (item.startDate !== undefined || item.graduationDate !== undefined) {
    return { startDate: item.startDate ?? '', graduationDate: item.graduationDate ?? '' }
  }
  const range = item.dates.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  return range
    ? { startDate: range[1], graduationDate: range[2] }
    : { startDate: '', graduationDate: item.dates }
}

export function scoreValue(value) {
  return value.replace(/%/g, '').trim()
}

export function formatScore({ scoreType = 'GPA', score = '' }) {
  const value = scoreValue(score)
  if (!value) return ''
  return scoreType + ': ' + value + (scoreType === 'Percentage' ? '%' : '')
}
