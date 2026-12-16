import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Play, Square, Volume2, VolumeX } from "lucide-react";
import { limit } from "../extra/common";
import { Slider, lerp } from "./LabKit";

/* Theory */

export const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const SHARPS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
export const hertz = (midi: number, concert = 440) => concert * 2 ** ((midi - 69) / 12);
// The name of a note, spelled for a key when its names are passed in.
export const pitch = (midi: number, names = NOTES) => names[((Math.round(midi) % 12) + 12) % 12];
export const named = (midi: number, names = NOTES) =>
  pitch(midi, names) + (Math.floor(Math.round(midi) / 12) - 1);
// Steps above the root, in semitones.
export const SCALES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  pentatonic: [0, 2, 4, 7, 9],
  blues: [0, 3, 5, 6, 7, 10],
  "whole tone": [0, 2, 4, 6, 8, 10],
};
export const CHORDS: Record<string, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  suspended: [0, 5, 7],
  "major 7th": [0, 4, 7, 11],
  "dominant 7th": [0, 4, 7, 10],
  "minor 7th": [0, 3, 7, 10],
};
// Note names for a key: sharps or flats, whichever gives the scale more
// letters of its own, so E major reads G♯ where A♭ major reads A♭.
export function spell(root: number, scale: number[]) {
  const letters = (names: string[]) => new Set(scale.map((step) => names[(root + step) % 12][0])).size;
  const lean = letters(SHARPS) - letters(FLATS);
  return lean > 0 || (!lean && ![1, 3, 5, 8, 10].includes(root)) ? SHARPS : FLATS;
}
// The note a number of scale steps from the root, across octaves.
export function degree(root: number, scale: number[], index: number) {
  const octave = Math.floor(index / scale.length);
  return root + octave * 12 + scale[index - octave * scale.length];
}

// Chance for things decided at the moment they sound: a gust, a raindrop, a
// shuffled note. It is never called while rendering.
export const roll = (span = 1) => Math.random() * span;

/* Engine */

type Note = {
  /** Audio-clock time to sound at. Now, when left out. */
  when?: number;
  gain?: number;
  pan?: number;
  /** A bus to play into instead of the main output. */
  to?: AudioNode;
};
type Awake = { ctx: AudioContext; out: GainNode };
type Partial = [ratio: number, level: number, fall: number];
const METALS: Record<string, Partial[]> = {
  // A clamped comb tooth: a pure pitch with a brief glassy ring above it.
  tine: [
    [1, 1, 1],
    [6.27, 0.2, 0.1],
    [17.5, 0.06, 0.04],
  ],
  // A free bar, as in a glockenspiel or a tube chime.
  bar: [
    [1, 1, 1],
    [2.756, 0.5, 0.55],
    [5.404, 0.24, 0.3],
    [8.933, 0.09, 0.16],
  ],
  // Paired partials a few cycles apart make a bowl shimmer.
  bowl: [
    [1, 1, 1],
    [1.004, 0.7, 1],
    [2.71, 0.4, 0.6],
    [2.722, 0.3, 0.6],
    [5.15, 0.12, 0.3],
  ],
};
// A soft ceiling for a signal path. Anything quieter than the knee passes
// untouched, and louder peaks bend toward the limit instead of clipping.
export function ceiling(ctx: BaseAudioContext, knee: number, limit: number) {
  // The loudest input the curve describes. Anything beyond it sits at the limit.
  const reach = 8;
  const input = ctx.createGain();
  input.gain.value = 1 / reach;
  const bend = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  const room = limit - knee;
  for (let i = 0; i < curve.length; i++) {
    const value = ((i * 2) / (curve.length - 1) - 1) * reach;
    const over = Math.abs(value) - knee;
    curve[i] = over > 0 ? Math.sign(value) * (knee + room * Math.tanh(over / room)) : value;
  }
  bend.curve = curve;
  input.connect(bend);
  return { input, output: bend };
}
// One audio graph for one instrument. Nothing is created until `wake` runs
// inside a visitor's gesture, and `close` releases everything.
function createEngine(availability: (ready: boolean) => void) {
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let hiss: AudioBuffer | null = null;
  let level = 0.8;
  const strings = new Map<string, { buffer: AudioBuffer; period: number }>();

  // The press that removes an instrument can also unlock audio. Firefox
  // and WebKit reject a pending resume when cleanup closes that context.
  // Never update a replacement engine from the old one's promise.
  let resting = false;
  function resume() {
    const active = ctx;
    if (!active || document.hidden || active.state === "closed" || (!resting && active.state === "running"))
      return;
    resting = false;
    void active.resume().then(
      () => {
        if (active === ctx) availability(true);
      },
      () => {
        if (active === ctx && active.state !== "closed") availability(false);
      },
    );
  }
  function rest() {
    const active = ctx;
    if (!active || active.state === "closed" || resting) return;
    resting = true;
    void active.suspend().catch(() => {
      if (active === ctx) resting = false;
    });
  }
  function wake(): Awake | null {
    if (!ctx) {
      const legacy = window as unknown as { webkitAudioContext?: typeof AudioContext };
      const Maker = window.AudioContext ?? legacy.webkitAudioContext;
      if (!Maker) return null;
      try {
        ctx = new Maker();
        availability(true);
      } catch {
        availability(false);
        return null;
      }
      out = ctx.createGain();
      out.gain.value = level;
      // A gentle compressor evens out chords and fast runs. The ceiling after
      // it guarantees that even the loudest moment never clips.
      const squeeze = ctx.createDynamicsCompressor();
      squeeze.threshold.value = -14;
      squeeze.knee.value = 12;
      squeeze.ratio.value = 6;
      const top = ceiling(ctx, 0.6, 0.95);
      out.connect(squeeze).connect(top.input);
      top.output.connect(ctx.destination);
    }
    resume();
    return { ctx, out: out! };
  }
  // The gain every voice ends in, on its way to the output or a chosen bus.
  function strip({ ctx, out }: Awake, note: Note) {
    const amp = ctx.createGain();
    if (note.pan) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = limit(note.pan, -1, 1);
      amp.connect(pan).connect(note.to ?? out);
    } else amp.connect(note.to ?? out);
    return amp;
  }
  const begin = (audio: Awake, note: Note) => Math.max(audio.ctx.currentTime, note.when ?? 0);
  function noise({ ctx }: Awake) {
    if (hiss) return hiss;
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return hiss;
  }
  // A plucked string by Karplus and Strong: a burst of noise circulates in a
  // short loop that averages neighbors, so high harmonics die away first.
  function string({ ctx }: Awake, midi: number, bright: number, long: number) {
    const name = [Math.round(midi * 4), bright, long].join();
    const held = strings.get(name);
    if (held) return held;
    const freq = hertz(midi);
    const size = Math.max(2, Math.round(ctx.sampleRate / freq));
    const seconds = Math.min(4, long * lerp(3.4, 1.3, limit((midi - 36) / 52, 0, 1)));
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const line = new Float32Array(size);
    let last = 0;
    for (let i = 0; i < size; i++) {
      last += (Math.random() * 2 - 1 - last) * (0.25 + bright * 0.7);
      line[i] = last;
    }
    // Plucking a fifth of the way along removes every fifth harmonic.
    const pick = Math.max(1, Math.round(size * 0.19));
    for (let i = size - 1; i >= pick; i--) line[i] -= line[i - pick];
    const peak = line.reduce((most, value) => Math.max(most, Math.abs(value)), 0.001);
    const blend = 0.5 - bright * 0.38;
    const keep = 0.001 ** (1 / (seconds * 0.85 * freq));
    const fade = ctx.sampleRate * 0.04;
    for (let i = 0, at = 0; i < data.length; i++) {
      const value = line[at];
      const after = at + 1 === size ? 0 : at + 1;
      data[i] = (value / peak) * Math.min(1, (data.length - i) / fade);
      line[at] = keep * ((1 - blend) * value + blend * line[after]);
      at = after;
    }
    if (strings.size > 28) strings.delete(strings.keys().next().value!);
    const made = { buffer, period: size + blend };
    strings.set(name, made);
    return made;
  }
  return {
    wake,
    /** Seconds on the audio clock, or wall time before any sound exists. */
    time: () => (ctx ? ctx.currentTime : performance.now() / 1000),
    mix(next: number) {
      level = next;
      if (ctx && out) out.gain.setTargetAtTime(next, ctx.currentTime, 0.02);
    },
    rest,
    resume,
    close() {
      resting = false;
      if (ctx && ctx.state !== "closed") void ctx.close().catch(() => {});
      ctx = out = hiss = null;
      strings.clear();
    },
    /** A view of the output for scopes and meters. Null until sound exists. */
    scope(from?: AudioNode) {
      if (!ctx || !out) return null;
      const probe = ctx.createAnalyser();
      probe.fftSize = 1024;
      (from ?? out).connect(probe);
      return probe;
    },
    /** Returns a function that damps the string. `bend` slides the pitch up by semitones after the pluck. */
    pluck(midi: number, note: Note & { bright?: number; long?: number; bend?: number } = {}) {
      const audio = wake();
      if (!audio) return () => {};
      const { ctx } = audio;
      const { buffer, period } = string(audio, midi, note.bright ?? 0.5, note.long ?? 1);
      const source = ctx.createBufferSource();
      const start = begin(audio, note);
      const rate = (hertz(midi) * period) / ctx.sampleRate;
      source.buffer = buffer;
      source.playbackRate.setValueAtTime(rate, start);
      if (note.bend) source.playbackRate.setTargetAtTime(rate * 2 ** (note.bend / 12), start + 0.06, 0.07);
      const amp = strip(audio, note);
      amp.gain.value = note.gain ?? 0.6;
      source.connect(amp);
      source.start(start);
      let damped = false;
      return (fade = 0.06, when = 0) => {
        if (damped || ctx.state === "closed") return;
        damped = true;
        const at = Math.max(ctx.currentTime, when);
        amp.gain.setTargetAtTime(0, at, fade / 3);
        source.stop(at + fade * 2);
      };
    },
    /** A plain oscillator note with a soft start and end. `cut` rounds it with a low-pass filter. */
    tone(
      midi: number,
      note: Note & {
        length?: number;
        type?: OscillatorType;
        attack?: number;
        release?: number;
        hz?: number;
        cut?: number;
      } = {},
    ) {
      const audio = wake();
      if (!audio) return;
      const start = begin(audio, note);
      const length = note.length ?? 0.4;
      const release = note.release ?? 0.15;
      const osc = audio.ctx.createOscillator();
      osc.type = note.type ?? "sine";
      osc.frequency.value = note.hz ?? hertz(midi);
      const amp = strip(audio, note);
      amp.gain.setValueAtTime(0, start);
      amp.gain.linearRampToValueAtTime(note.gain ?? 0.3, start + (note.attack ?? 0.008));
      amp.gain.setTargetAtTime(0, start + length, release / 3);
      if (note.cut) {
        const filter = audio.ctx.createBiquadFilter();
        filter.frequency.value = note.cut;
        osc.connect(filter).connect(amp);
      } else osc.connect(amp);
      osc.start(start);
      osc.stop(start + length + release * 2);
    },
    /** A struck metal voice: a few partials that each fade at their own pace. */
    bell(midi: number, note: Note & { long?: number; metal?: string; hz?: number } = {}) {
      const audio = wake();
      if (!audio) return;
      const start = begin(audio, note);
      const long = note.long ?? 2.2;
      const amp = strip(audio, note);
      amp.gain.value = note.gain ?? 0.4;
      for (const [ratio, level, fall] of METALS[note.metal ?? "bar"]) {
        const freq = (note.hz ?? hertz(midi)) * ratio;
        if (freq > 15000) continue;
        const osc = audio.ctx.createOscillator();
        osc.frequency.value = freq;
        const ring = audio.ctx.createGain();
        ring.gain.setValueAtTime(0, start);
        ring.gain.linearRampToValueAtTime(level, start + 0.003);
        ring.gain.setTargetAtTime(0, start + 0.003, (long * fall) / 5);
        osc.connect(ring).connect(amp);
        osc.start(start);
        osc.stop(start + long * fall * 1.5 + 0.1);
      }
    },
    /** A warm keyboard note for chords and theory tools. */
    keys(midi: number, note: Note & { length?: number; long?: number } = {}) {
      const audio = wake();
      if (!audio) return;
      const start = begin(audio, note);
      const long = note.long ?? 1.6;
      const amp = strip(audio, note);
      amp.gain.value = note.gain ?? 0.3;
      if (note.length) amp.gain.setTargetAtTime(0, start + note.length, 0.05);
      for (const [ratio, level, fall] of [
        [1, 1, 1],
        [2, 0.3, 0.5],
        [3, 0.1, 0.3],
      ]) {
        const osc = audio.ctx.createOscillator();
        osc.type = ratio === 1 ? "triangle" : "sine";
        osc.frequency.value = hertz(midi) * ratio;
        const ring = audio.ctx.createGain();
        ring.gain.setValueAtTime(0, start);
        ring.gain.linearRampToValueAtTime(level, start + 0.006);
        ring.gain.setTargetAtTime(0, start + 0.006, (long * fall) / 4);
        osc.connect(ring).connect(amp);
        osc.start(start);
        osc.stop(start + Math.min(long * 1.6, (note.length ?? 9) + 0.4));
      }
    },
    /** One synthesized drum or cymbal. */
    drum(kind: string, note: Note = {}) {
      const audio = wake();
      if (!audio) return;
      const { ctx } = audio;
      const start = begin(audio, note);
      const amp = strip(audio, note);
      amp.gain.value = note.gain ?? 0.8;
      const burst = (
        length: number,
        type: BiquadFilterType,
        freq: number,
        peak: number,
        q = 0.8,
        delay = 0,
      ) => {
        const source = ctx.createBufferSource();
        source.buffer = noise(audio);
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = freq;
        filter.Q.value = q;
        const shape = ctx.createGain();
        shape.gain.setValueAtTime(peak, start + delay);
        shape.gain.exponentialRampToValueAtTime(0.0008, start + delay + length);
        source.connect(filter).connect(shape).connect(amp);
        source.start(start + delay, Math.random() * 0.5);
        source.stop(start + delay + length + 0.02);
      };
      const thump = (
        type: OscillatorType,
        from: number,
        to: number,
        drop: number,
        length: number,
        peak: number,
      ) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(from, start);
        osc.frequency.exponentialRampToValueAtTime(to, start + drop);
        const shape = ctx.createGain();
        shape.gain.setValueAtTime(peak, start);
        shape.gain.exponentialRampToValueAtTime(0.0008, start + length);
        osc.connect(shape).connect(amp);
        osc.start(start);
        osc.stop(start + length + 0.02);
      };
      const toms: Record<string, number> = { low: 92, mid: 128, high: 176 };
      if (kind === "kick") {
        thump("sine", 160, 46, 0.11, 0.42, 1);
        burst(0.02, "lowpass", 3000, 0.25);
      } else if (kind === "snare") {
        thump("triangle", 240, 170, 0.06, 0.16, 0.5);
        burst(0.2, "highpass", 1400, 0.7);
      } else if (kind === "hat") burst(0.05, "highpass", 7200, 0.45);
      else if (kind === "open") burst(0.34, "highpass", 6800, 0.4);
      else if (kind === "clap") {
        for (const delay of [0, 0.011, 0.023]) burst(0.03, "bandpass", 1300, 0.6, 1.4, delay);
        burst(0.2, "bandpass", 1300, 0.5, 1.2, 0.03);
      } else if (kind === "rim") {
        thump("triangle", 820, 760, 0.02, 0.05, 0.5);
        burst(0.015, "highpass", 2500, 0.4);
      } else if (kind === "cowbell") {
        thump("square", 545, 545, 0.1, 0.28, 0.22);
        thump("square", 815, 815, 0.1, 0.28, 0.18);
      } else if (kind === "crash") {
        burst(1.3, "highpass", 4800, 0.5);
        burst(0.5, "bandpass", 3200, 0.3, 2);
      } else if (kind === "ride") {
        burst(0.7, "bandpass", 7600, 0.28, 3);
        thump("square", 5300, 5300, 0.1, 0.3, 0.03);
      } else if (kind === "shaker") burst(0.07, "bandpass", 6200, 0.3, 1.5);
      else if (kind === "tick" || kind === "tock")
        thump("square", kind === "tick" ? 1760 : 1175, 880, 0.03, 0.05, 0.5);
      else {
        const tune = toms[kind] ?? 128;
        thump("sine", tune * 1.6, tune, 0.09, 0.36, 0.9);
        burst(0.03, "bandpass", tune * 6, 0.2);
      }
    },
    /** A tone that sounds until stopped, for sliding and sustained pitches. */
    hold(hz: number, note: { type?: OscillatorType; gain?: number; attack?: number; to?: AudioNode } = {}) {
      const audio = wake();
      if (!audio) return null;
      const { ctx } = audio;
      const osc = ctx.createOscillator();
      osc.type = note.type ?? "sine";
      osc.frequency.value = hz;
      const amp = ctx.createGain();
      amp.gain.value = 0;
      amp.gain.setTargetAtTime(note.gain ?? 0.3, ctx.currentTime, note.attack ?? 0.03);
      const wobble = ctx.createOscillator();
      wobble.frequency.value = 5.5;
      const depth = ctx.createGain();
      depth.gain.value = 0;
      wobble.connect(depth).connect(osc.detune);
      osc.connect(amp).connect(note.to ?? audio.out);
      osc.start();
      wobble.start();
      return {
        tune: (next: number, glide = 0.03) => osc.frequency.setTargetAtTime(next, ctx.currentTime, glide),
        level: (next: number, glide = 0.03) => amp.gain.setTargetAtTime(next, ctx.currentTime, glide),
        vibrato: (cents: number) => depth.gain.setTargetAtTime(cents, ctx.currentTime, 0.05),
        shape(type: OscillatorType) {
          osc.type = type;
        },
        stop(release = 0.08) {
          amp.gain.setTargetAtTime(0, ctx.currentTime, release / 3);
          osc.stop(ctx.currentTime + release * 2);
          wobble.stop(ctx.currentTime + release * 2);
        },
      };
    },
  };
}
export type Engine = ReturnType<typeof createEngine>;
export type Held = NonNullable<ReturnType<Engine["hold"]>>;

const idle = () => () => {};
// The audio engine for one instrument, with its volume and mute state. Sound
// pauses while the page is hidden and is released when the instrument leaves.
export function useSound() {
  const [available, availability] = useState(true);
  const [engine] = useState(() => createEngine(availability));
  const [level, setLevel] = useState(80);
  const [muted, setMuted] = useState(false);
  const supported = useSyncExternalStore(
    idle,
    () => "AudioContext" in window || "webkitAudioContext" in window,
    () => true,
  );
  useEffect(() => engine.mix(muted ? 0 : level / 100), [engine, level, muted]);
  useEffect(() => {
    const watch = () => (document.hidden ? engine.rest() : engine.resume());
    // Some browsers only let sound begin as a press ends. Once an instrument
    // has been started, the end of any later press lets it carry on.
    const unlock = () => !document.hidden && engine.resume();
    document.addEventListener("visibilitychange", watch);
    document.addEventListener("pointerup", unlock);
    document.addEventListener("keyup", unlock);
    return () => {
      document.removeEventListener("visibilitychange", watch);
      document.removeEventListener("pointerup", unlock);
      document.removeEventListener("keyup", unlock);
      engine.close();
    };
  }, [engine]);
  return { engine, level, setLevel, muted, setMuted, supported: supported && available };
}
export type Sound = ReturnType<typeof useSound>;
// Calls `beat` a moment ahead of every step, timed on the audio clock so the
// rhythm stays even when the page is busy. `show` runs a visual update at the
// instant its step is heard.
export function useClock(
  engine: Engine,
  running: boolean,
  gap: (step: number) => number,
  beat: (step: number, when: number, show: (update: () => void) => void) => void,
) {
  const latest = useRef({ gap, beat });
  useEffect(() => {
    latest.current = { gap, beat };
  });
  useEffect(() => {
    if (!running) return;
    let step = 0;
    let next = engine.time() + 0.08;
    const pending = new Set<ReturnType<typeof setTimeout>>();
    const show = (when: number) => (update: () => void) => {
      const timer = setTimeout(
        () => {
          pending.delete(timer);
          update();
        },
        Math.max(0, (when - engine.time()) * 1000),
      );
      pending.add(timer);
    };
    const timer = setInterval(() => {
      const now = engine.time();
      // After a pause, pick up from now instead of rushing through missed steps.
      if (next < now - 0.3) next = now + 0.05;
      while (next < now + 0.13) {
        latest.current.beat(step, next, show(next));
        next += Math.max(0.02, latest.current.gap(step));
        step++;
      }
    }, 25);
    return () => {
      clearInterval(timer);
      pending.forEach(clearTimeout);
    };
  }, [engine, running]);
}
// Plays a short run of notes at once. Every note is placed on the audio clock
// up front, and `show` marks each one on screen as it sounds.
export function useRun(engine: Engine) {
  const [pending] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => pending.forEach(clearTimeout), [pending]);
  return useCallback(
    (
      count: number,
      gap: number,
      play: (index: number, when: number) => void,
      show?: (index: number) => void,
    ) => {
      engine.wake();
      const start = engine.time() + 0.04;
      pending.forEach(clearTimeout);
      pending.clear();
      for (let i = 0; i <= count; i++) {
        if (i < count) play(i, start + i * gap);
        if (!show) continue;
        // One more call past the end lets the caller clear its last mark.
        const timer = setTimeout(
          () => {
            pending.delete(timer);
            show(i < count ? i : -1);
          },
          (0.04 + i * gap) * 1000,
        );
        pending.add(timer);
      }
    },
    [engine, pending],
  );
}

/* Controls */

export function Volume({ sound }: { sound: Sound }) {
  return (
    <div className="snd-volume">
      <div className="fx-actions">
        <button
          type="button"
          aria-label="Mute"
          aria-pressed={sound.muted}
          onClick={() => sound.setMuted(!sound.muted)}
        >
          {sound.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>
      <Slider label="Volume" value={sound.level} set={sound.setLevel} text={sound.level + "%"} />
      {!sound.supported && (
        <p className="lab-note" role="status">
          Audio is unavailable. Try playing again to reconnect. Everything the instrument plays is still
          shown.
        </p>
      )}
    </div>
  );
}
export function Run({
  running,
  toggle,
  label = "Play",
  disabled,
}: {
  running: boolean;
  toggle: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button type="button" aria-pressed={running} disabled={disabled} onClick={toggle}>
      {running ? <Square size={15} /> : <Play size={16} />}
      {running ? "Stop" : label}
    </button>
  );
}
// A labeled native menu, for choices too many to lay out as buttons.
export function Pick({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: string;
  set: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <label className="lab-slider snd-pick">
      <span>{label}</span>
      <select value={value} onChange={(event) => set(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
// Something that is played by pressing it. A pointer sounds it on the way
// down, like a real key or string. Keyboards and screen readers sound it by
// activating the button.
export function Strike({
  play,
  children,
  ...rest
}: {
  play: () => void;
  children?: ReactNode;
} & Omit<ComponentProps<"button">, "onPointerDown" | "onClick" | "type">) {
  return (
    <button
      type="button"
      {...rest}
      onPointerDown={(event) => {
        if (event.button === 0) play();
      }}
      onClick={(event) => {
        if (!event.detail) play();
      }}
    >
      {children}
    </button>
  );
}
const BLACK = [1, 3, 6, 8, 10];
// A piano-shaped row of real buttons. Black keys sit over the gaps between
// the white keys they belong to.
export function Keys({
  from,
  whites,
  press,
  lit,
  held,
  sounding,
  mark,
  instant,
}: {
  from: number;
  whites: number;
  press: (midi: number) => void;
  /** Keys that carry a dot, such as the notes of a scale. */
  lit?: (midi: number) => boolean;
  /** Keys that latch. Each one is announced as a toggle. */
  held?: (midi: number) => boolean;
  /** Keys shown as going down while their note plays. */
  sounding?: (midi: number) => boolean;
  mark?: (midi: number) => string;
  /** Sound on the way down instead of on release. For free playing only. */
  instant?: boolean;
}) {
  const keys: { midi: number; black: boolean; slot: number }[] = [];
  for (let midi = from, slot = 0; slot < whites; midi++) {
    const black = BLACK.includes(((midi % 12) + 12) % 12);
    keys.push({ midi, black, slot });
    if (!black) slot++;
  }
  return (
    <div className="snd-keys" role="group" aria-label="Keyboard">
      {keys.map(({ midi, black, slot }) => {
        const shared = {
          "data-black": black,
          "data-lit": lit?.(midi) ?? false,
          "data-held": sounding?.(midi) ?? false,
          "aria-pressed": held ? held(midi) : undefined,
          "aria-label": named(midi),
          style: {
            "--start-note": (slot / whites) * 100 + "%",
            "--note-width": ((black ? 0.6 : 1) / whites) * 100 + "%",
          } as CSSProperties,
        };
        const label = mark && <span>{mark(midi)}</span>;
        return instant ? (
          <Strike key={midi} {...shared} play={() => press(midi)}>
            {label}
          </Strike>
        ) : (
          <button key={midi} type="button" {...shared} onClick={() => press(midi)}>
            {label}
          </button>
        );
      })}
    </div>
  );
}
