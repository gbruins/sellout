/**
 * The 5-minute window a wait estimate falls in, never below 5–10, e.g. 12 → { low: 10, high: 15 }.
 * The server's receipt email (formatWaitRange in NotificationService.js) shows the same range.
 */
export function waitRange(minutes: number): { low: number, high: number } {
    const low = Math.max(5, Math.floor(minutes / 5) * 5)

    return { low, high: low + 5 }
}
