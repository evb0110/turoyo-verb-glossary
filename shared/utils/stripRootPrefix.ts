// Remove the leading root label from an entry's head paragraph so editors see only the etymology body.
export function stripRootPrefix(head: string, root: string): string {
    const trimmedHead = head.trim()
    const trimmedRoot = root.trim()
    if (!trimmedHead) return ''
    if (!trimmedRoot) return trimmedHead
    if (trimmedHead.toLowerCase().startsWith(trimmedRoot.toLowerCase())) {
        return trimmedHead.slice(trimmedRoot.length).replace(/^[\s:]+/u, '').trim()
    }
    return trimmedHead
}
