/**
 * A US number in E.164 ("+15304604662") as people write it: "(530) 460-4662". Anything else
 * comes back unchanged.
 */
export function formatUsPhone(e164: string): string {
    const match = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164)
    return match ? `(${match[1]}) ${match[2]}-${match[3]}` : e164
}
