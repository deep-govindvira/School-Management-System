export function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

export function getErrorMessage(err: unknown, fallback = 'Operation failed'): string {
  return err instanceof Error ? err.message : fallback;
}
