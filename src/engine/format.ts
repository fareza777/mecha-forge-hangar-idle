const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];

export function formatNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value < 1000) {
    return Math.floor(value).toString();
  }
  const tier = Math.min(SUFFIXES.length - 1, Math.floor(Math.log10(value) / 3));
  const scaled = value / Math.pow(10, tier * 3);
  if (scaled >= 100) return `${scaled.toFixed(0)}${SUFFIXES[tier]}`;
  if (scaled >= 10) return `${scaled.toFixed(1)}${SUFFIXES[tier]}`;
  return `${scaled.toFixed(2)}${SUFFIXES[tier]}`;
}

export function formatRate(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value < 10) return value.toFixed(1);
  return formatNumber(value);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem.toString().padStart(2, '0')}s`;
  return `${rem}s`;
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
