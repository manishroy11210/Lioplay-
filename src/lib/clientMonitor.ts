const sentFingerprints = new Set<string>();

export function reportClientConnectionError(params: {
  source: 'webrtc' | 'websocket' | 'firestore' | 'mic' | 'client';
  code: string;
  message: string;
  roomId?: string;
}): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  const cleanCode = String(params.code || 'unknown').slice(0, 60);
  const cleanMsg = String(params.message || 'Unknown error').slice(0, 240);
  const fp = `${params.source}:${cleanCode}:${params.roomId || ''}`;
  if (sentFingerprints.has(fp)) return;
  sentFingerprints.add(fp);
  window.setTimeout(() => sentFingerprints.delete(fp), 60_000);

  fetch('/api/client-error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: params.source,
      code: cleanCode,
      message: cleanMsg,
      roomId: params.roomId ? String(params.roomId).slice(0, 80) : undefined,
    }),
  }).catch(() => {});
}
