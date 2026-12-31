// Peave's soft background tune. It is made live by the phone (Web Audio), so there is no music file
// to download, it works offline, and it never repeats exactly. Slow warm chords with a few gentle,
// kalimba-like notes on top.
// Browsers only allow sound after the first tap, so the tune waits for that.

const KEY = 'peave_music'; // 'off' when the user turned it off
const CHORD_SECONDS = 9;

// D major pentatonic, so every note fits every chord
const NOTES = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99];
const CHORDS = [[146.83, 220, 369.99], [123.47, 220, 293.66], [98, 196, 293.66], [110, 220, 329.63]];

/** Builds the sound chain. Returns a function that writes the music between two moments in time. */
export const createTune = (ctx: BaseAudioContext, out: AudioNode) => {
  // A quiet echo gives the notes some air
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.62;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 1400;
  const echoLevel = ctx.createGain();
  echoLevel.gain.value = 0.38;
  echo.connect(echoTone).connect(echoLevel).connect(echo);
  echoLevel.connect(out);

  const padTone = ctx.createBiquadFilter();
  padTone.type = 'lowpass';
  padTone.frequency.value = 620;
  padTone.connect(out);

  const voice = (type: OscillatorType, freq: number, start: number, end: number, to: AudioNode, shape: (g: AudioParam) => void) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    shape(gain.gain);
    osc.connect(gain).connect(to);
    osc.start(start);
    osc.stop(end);
    osc.onended = () => gain.disconnect();
    return gain;
  };

  const chord = (at: number, index: number) => CHORDS[index % CHORDS.length].forEach((freq, i) =>
    voice('triangle', freq * (1 + (i - 1) * 0.0015), at, at + CHORD_SECONDS + 4, padTone, g => {
      g.linearRampToValueAtTime(0.16, at + 3.5);
      g.setValueAtTime(0.16, at + CHORD_SECONDS - 1);
      g.linearRampToValueAtTime(0, at + CHORD_SECONDS + 3.5);
    }));

  const pluck = (at: number, freq: number, level: number) => {
    const main = voice('sine', freq, at, at + 3.2, out, g => {
      g.linearRampToValueAtTime(level, at + 0.012);
      g.exponentialRampToValueAtTime(0.0001, at + 3);
    });
    main.connect(echo);
    voice('sine', freq * 3, at, at + 0.5, out, g => {
      g.linearRampToValueAtTime(level * 0.12, at + 0.006);
      g.exponentialRampToValueAtTime(0.0001, at + 0.45);
    });
  };

  let nextChord = 0;
  let chordIndex = 0;
  let nextNote = 2.5;
  let step = 3;
  return (from: number, until: number) => {
    // After a pause, carry on from now instead of playing everything that was missed
    if (nextChord < from) nextChord = from;
    if (nextNote < from) nextNote = from + 1.5;
    for (; nextChord < until; nextChord += CHORD_SECONDS) chord(nextChord, chordIndex++);
    while (nextNote < until) {
      step = Math.min(NOTES.length - 1, Math.max(0, step + Math.round((Math.random() - 0.5) * 5)));
      pluck(nextNote, NOTES[step], 0.13 + Math.random() * 0.07);
      nextNote += [1.1, 1.65, 2.2, 3.3][Math.floor(Math.random() * 4)];
    }
  };
};

const VOLUME = 0.32;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let allowed = false; // the page is open and someone is logged in
const listeners = new Set<() => void>();

export const musicIsOn = () => {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return false; }
};

export const onMusicChange = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

const play = () => {
  if (!allowed || !musicIsOn() || document.hidden || !('AudioContext' in window)) return;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'playback' });
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const write = createTune(ctx, master);
    const context = ctx;
    timer = setInterval(() => { if (context.state === 'running') write(context.currentTime + 0.1, context.currentTime + 3); }, 1000);
  }
  const { currentTime } = ctx;
  master!.gain.cancelScheduledValues(currentTime);
  master!.gain.setTargetAtTime(VOLUME, currentTime, 1.2); // fades in
  void ctx.resume().catch(() => undefined);
};

const pause = () => {
  if (!ctx || !master) return;
  const context = ctx;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  setTimeout(() => { if (!allowed || !musicIsOn() || document.hidden) void context.suspend().catch(() => undefined); }, 600);
};

const onVisibility = () => (document.hidden ? pause() : play());

/** Start listening for the first tap. Returns a function that stops the music (used on logout). */
export const startMusic = () => {
  allowed = true;
  const taps = ['pointerup', 'keydown'] as const;
  const onTap = () => { if (!ctx || ctx.state !== 'running') play(); };
  taps.forEach(t => window.addEventListener(t, onTap, { passive: true }));
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    allowed = false;
    taps.forEach(t => window.removeEventListener(t, onTap));
    document.removeEventListener('visibilitychange', onVisibility);
    clearInterval(timer);
    void ctx?.close().catch(() => undefined);
    ctx = null;
    master = null;
  };
};

export const setMusicOn = (on: boolean) => {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* it still changes for this visit */ }
  if (on) play();
  else pause();
  listeners.forEach(l => l());
};
