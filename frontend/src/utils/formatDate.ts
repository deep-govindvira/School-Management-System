export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString();
}

export function formatCurrencyMinor(minor: number, currency?: string): string {
  const formatted = `$${(minor / 100).toFixed(2)}`;
  return currency ? `${formatted} ${currency}` : formatted;
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function formatDetailKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function formatAuditDetails(raw: string | null): { label: string; value: string }[] {
  if (!raw || raw.trim() === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.entries(parsed as Record<string, unknown>)
        .filter(([, v]) => v !== null && v !== undefined && String(v) !== '')
        .map(([k, v]) => ({
          label: formatDetailKey(k),
          value: typeof v === 'object' ? JSON.stringify(v) : String(v),
        }));
    }
    return [{ label: 'Info', value: String(parsed) }];
  } catch {
    return [{ label: 'Info', value: raw }];
  }
}
