// Short synthesised sounds, so the page has no audio files to download.
const key = 'chess-sound';
let context: AudioContext | undefined;
let on = true;
try {
  on = localStorage.getItem(key) !== 'off';
} catch {
  // Without storage the sound setting lasts for this visit.
}

type Name = 'move' | 'capture' | 'check' | 'right' | 'wrong' | 'message';
const tones: Record<Exclude<Name, 'move' | 'capture'>, [pitch: number, delay: number][]> = {
  check: [[620, 0], [620, .11]],
  right: [[523, 0], [659, .09], [784, .18]],
  wrong: [[220, 0], [185, .13]],
  message: [[880, 0], [1175, .07]],
};

function tone(ctx: AudioContext, pitch: number, start: number, length: number, volume: number, type: OscillatorType) {
  const wave = ctx.createOscillator();
  const gain = ctx.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(pitch, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + .004);
  gain.gain.exponentialRampToValueAtTime(.0001, start + length);
  wave.connect(gain).connect(ctx.destination);
  wave.start(start);
  wave.stop(start + length);
}

function knock(ctx: AudioContext, start: number, pitch: number) {
  const noise = ctx.createBufferSource();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * .05, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch * 6;
  const gain = ctx.createGain();
  gain.gain.value = .5;
  noise.buffer = buffer;
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(start);
  tone(ctx, pitch, start, .09, .3, 'sine');
}

// Browsers only allow sound after a tap or a key press.
for (const event of ['pointerdown', 'keydown']) {
  addEventListener(event, () => {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
  }, { passive: true });
}

export function play(name: Name) {
  if (!on || context?.state !== 'running') return;
  const now = context.currentTime;
  if (name === 'move') knock(context, now, 190);
  else if (name === 'capture') {
    knock(context, now, 240);
    knock(context, now + .06, 150);
  } else for (const [pitch, delay] of tones[name]) tone(context, pitch, now + delay, .22, .13, 'triangle');
}

export const soundOn = () => on;
export function toggleSound() {
  on = !on;
  try {
    localStorage.setItem(key, on ? 'on' : 'off');
  } catch {
    // Same as above.
  }
}
