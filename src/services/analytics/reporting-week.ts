export function mondayOf(date: string) {
  const day = new Date(date)
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7))
  return day.toISOString().slice(0, 10)
}

export function reportingWeek(today: string, previous = false) {
  const monday = mondayOf(today)
  if (!previous) return { start: monday, end: today }
  const end = new Date(monday)
  end.setUTCDate(end.getUTCDate() - 1)
  const sunday = end.toISOString().slice(0, 10)
  return { start: mondayOf(sunday), end: sunday }
}
