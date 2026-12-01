/** Months since year 0, so two dates can be subtracted */
export const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth()
