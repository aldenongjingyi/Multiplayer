let ctx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "square",
  volume: number = 0.08
): void {
  const ac = ensureContext();
  if (!ac) return;

  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  gain.gain.setValueAtTime(volume, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);

  osc.connect(gain);
  gain.connect(ac.destination);

  osc.start();
  osc.stop(ac.currentTime + duration);
}

export function playPaddleHit(): void {
  playTone(440, 0.08, "square", 0.06);
}

export function playWallBounce(): void {
  playTone(220, 0.06, "triangle", 0.04);
}

export function playScore(): void {
  playTone(330, 0.15, "sawtooth", 0.07);
  setTimeout(() => playTone(220, 0.2, "sawtooth", 0.05), 150);
}

export function playReveal(): void {
  const ac = ensureContext();
  if (!ac) return;

  const notes = [330, 440, 554, 659];
  notes.forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.3, "sine", 0.1), i * 120);
  });
}

export function playCountdown(): void {
  playTone(440, 0.1, "sine", 0.06);
}

export function playGo(): void {
  playTone(880, 0.2, "sine", 0.1);
}

export function initAudio(): void {
  ensureContext();
}
