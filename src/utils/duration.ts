const pad = (n: number) => String(n).padStart(2, '0')

/** A stopwatch-style duration: `38:12`, or `1:02:40` past an hour. */
export function formatDuration(totalSeconds: number) {
    const s = Math.max(0, Math.floor(totalSeconds))
    const hours = Math.floor(s / 3600)
    const minutes = Math.floor((s % 3600) / 60)
    const seconds = s % 60

    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}
