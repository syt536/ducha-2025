const WEEKEND_DAYS = new Set([0, 6])

export interface BusinessDayOptions {
  holidays?: Set<string>
}

const formatDate = (date: Date) => date.toISOString().slice(0, 10)

export const isWorkingDay = (date: Date, options: BusinessDayOptions = {}): boolean => {
  const key = formatDate(date)
  if (options.holidays?.has(key)) {
    return false
  }
  return !WEEKEND_DAYS.has(date.getDay())
}

export const addWorkingDays = (start: Date, days: number, options: BusinessDayOptions = {}): Date => {
  if (days <= 0) {
    return new Date(start)
  }

  const deadline = new Date(start)
  let remaining = days
  while (remaining > 0) {
    deadline.setDate(deadline.getDate() + 1)
    if (isWorkingDay(deadline, options)) {
      remaining -= 1
    }
  }
  return deadline
}

export const countRemainingWorkingDays = (start: Date, end: Date, options: BusinessDayOptions = {}): number => {
  const cursor = new Date(start)
  let count = 0
  while (cursor < end) {
    if (isWorkingDay(cursor, options)) {
      count += 1
    }
    cursor.setDate(cursor.getDate() + 1)
  }
  return count
}
