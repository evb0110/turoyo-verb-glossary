export function csvCell(value: unknown): string {
    const text = value === null || value === undefined
        ? ''
        : typeof value === 'object'
            ? JSON.stringify(value)
            : String(value)
    // Prevent spreadsheet formulas while preserving exact source text in the JSON export.
    const safe = /^[\s]*[=+\-@]/u.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
}
