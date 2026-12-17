import type { BusinessHour } from './types'

export interface DaySchedule {
  weekday: number
  ranges: [string, string][]
}

export const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

/** Horario semanal del negocio (lunes a domingo), uniendo las franjas de todos los profesionales */
export function buildSchedule(hours: BusinessHour[]): DaySchedule[] {
  return [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
    const ranges = hours
      .filter((h) => h.weekday === weekday)
      .map((h) => [h.start_time.slice(0, 5), h.end_time.slice(0, 5)] as [string, string])
      .sort((a, b) => a[0].localeCompare(b[0]))
    const merged: [string, string][] = []
    for (const [start, end] of ranges) {
      const last = merged[merged.length - 1]
      if (last && start <= last[1]) {
        if (end > last[1]) last[1] = end
      } else {
        merged.push([start, end])
      }
    }
    return { weekday, ranges: merged }
  })
}
