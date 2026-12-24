import confetti from 'canvas-confetti';

export function fireCelebrationConfetti(): void {
  if (typeof window === 'undefined') return;
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  try {
    confetti({
      particleCount: 65,
      spread: 68,
      origin: { y: 0.72 },
      colors: ['#6366F1', '#10B981', '#0EA5E9', '#F59E0B', '#8B5CF6'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore canvas-confetti runtime failures in headless environments
  }
}
