/**
 * Extracts and parses a JSON object from an LLM response (stripping markdown fences if present).
 */
export function parseLlmJson<T>(raw: string, fallback: T): T {
  const cleaned = (raw || '').trim()
  if (!cleaned) return fallback

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenceMatch ? fenceMatch[1].trim() : cleaned

  try {
    return JSON.parse(candidate) as T
  } catch {
    const startObj = candidate.indexOf('{')
    const endObj = candidate.lastIndexOf('}')
    if (startObj >= 0 && endObj > startObj) {
      try {
        return JSON.parse(candidate.slice(startObj, endObj + 1)) as T
      } catch {
        return fallback
      }
    }
    return fallback
  }
}

export function truncateText(text: string, maxChars = 35000): string {
  if (!text) return ''
  if (text.length <= maxChars) return text
  return `${text.slice(0, maxChars)}\n\n[Truncated ${text.length - maxChars} trailing characters]`
}

export function toStringArray(val: unknown, limit = 25): string[] {
  if (!Array.isArray(val)) return []
  return val
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .slice(0, limit)
}

export function normalizeTables(
  val: unknown
): Array<{ title: string; headers: string[]; rows: string[][] }> {
  if (!Array.isArray(val)) return []
  return val
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t, idx) => ({
      title: String(t.title || `Table ${idx + 1}`).trim(),
      headers: Array.isArray(t.headers)
        ? t.headers.map((h) => String(h ?? '').trim())
        : [],
      rows: Array.isArray(t.rows)
        ? t.rows
            .filter((r) => Array.isArray(r))
            .map((r) => (r as unknown[]).map((c) => String(c ?? '').trim()))
        : [],
    }))
    .filter((t) => t.headers.length > 0 || t.rows.length > 0)
    .slice(0, 15)
}
