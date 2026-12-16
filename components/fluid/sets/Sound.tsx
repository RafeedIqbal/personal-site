import type { ComponentType } from "react";
import { sound } from "@/lib/fluid/sets/sound";
import type { Props } from "../extra/common";
import type { View } from "./LabKit";
import { DrumKit, Metronome, MusicBox } from "./SoundRhythm";
import { Chimes, Mixer, Tuner } from "./SoundSpace";
import { Bass, Guitar, Harp } from "./SoundStrings";
import { EarTrainer, Harmony } from "./SoundStudy";
import { Arpeggiator, Modular, Theremin } from "./SoundSynth";
import { ChordWheel, Scales } from "./SoundTheory";
import "./Sound.css";

type SoundKind = keyof typeof sound;
const instruments: Record<SoundKind, ComponentType<View>> = {
  metronome: Metronome,
  drumkit: DrumKit,
  musicbox: MusicBox,
  harp: Harp,
  guitar: Guitar,
  bass: Bass,
  chordwheel: ChordWheel,
  scales: Scales,
  harmony: Harmony,
  eartrainer: EarTrainer,
  theremin: Theremin,
  modular: Modular,
  arpeggiator: Arpeggiator,
  mixer: Mixer,
  chimes: Chimes,
  tuner: Tuner,
};

// Renders one instrument by kind. A missing or unknown variant falls back to
// the first mode, and the mode is passed down so swapping it keeps the
// instrument and its settings in place.
export default function Sound(props: Props) {
  const kind = props.part.kind as string;
  if (!(kind in instruments)) return null;
  const Instrument = instruments[kind as SoundKind];
  const modes: readonly string[] = sound[kind as SoundKind].modes;
  const variant = props.part.settings.variant;
  return <Instrument {...props} mode={variant && modes.includes(variant) ? variant : modes[0]} />;
}
