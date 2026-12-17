let context: AudioContext | null = null;

/** Called from the final answer tap so mobile browsers may unlock the later success chime. */
export function primeCompletionSound(): void {
  if (typeof window === 'undefined') return;
  const AudioContextClass = window.AudioContext;
  if (!AudioContextClass) return;
  try {
    context ??= new AudioContextClass();
    if (context.state === 'suspended') void context.resume().catch(() => undefined);
  } catch {
    /* Audio is optional; never block a review. */
  }
}

/** Two soft notes with a decaying harmonic, synthesized locally (no external asset/request). */
export function playCompletionSound(): void {
  if (!context) return;
  if (context.state === 'suspended') {
    void context
      .resume()
      .then(() => playCompletionSound())
      .catch(() => undefined);
    return;
  }
  if (context.state !== 'running') return;
  try {
    const start = context.currentTime;
    for (const [index, note] of [587.33, 783.99].entries()) {
      const at = start + index * 0.105;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(note, at);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.085, at + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.31);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.32);
    }
  } catch {
    /* No audible output is better than a failed completion screen. */
  }
}
