export function retrySeconds(value: string | null, now = Date.now()) {
  if (!value) return;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) ? seconds : undefined;
  }
  if (!/^[A-Za-z]{3}, \d\d [A-Za-z]{3} \d{4} \d\d:\d\d:\d\d GMT$/.test(value))
    return;
  const date = Date.parse(value);
  if (date > now && new Date(date).toUTCString() === value)
    return Math.ceil((date - now) / 1000);
}
