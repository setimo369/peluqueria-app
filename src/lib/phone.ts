/** Devuelve solo dígitos con código de país. "70012345" -> "59170012345" */
export function normalizePhone(input: string, countryCode: string): string {
  const trimmed = input.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (!digits) return ''
  if (trimmed.startsWith('+')) return digits
  if (digits.startsWith('00')) return digits.slice(2)
  if (digits.startsWith(countryCode) && digits.length > countryCode.length + 6) return digits
  return countryCode + digits.replace(/^0+/, '')
}
