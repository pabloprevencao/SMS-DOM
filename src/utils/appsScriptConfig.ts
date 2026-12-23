export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwF4Ss-YUXFHGN3899jc0aAY7YM2CLtruFwijsKuLJFVPSqPqKJFIISbXIjSqqCQT13/exec';

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/')
    );
  } catch {
    return false;
  }
}

export function resolveClientAppsScriptUrl(envUrl?: string): string {
  const candidate = String(envUrl || '').trim();
  if (candidate && isValidAppsScriptUrl(candidate)) {
    return candidate;
  }
  return DEFAULT_APPS_SCRIPT_URL;
}
