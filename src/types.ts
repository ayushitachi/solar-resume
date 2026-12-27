import type * as THREE from 'three';

export type Triple = [number, number, number];
export type Link = [label: string, href: string];
export type Stat = [figure: string, meaning: string];

/** Someone who lives at a place and has something to say about the work. */
export interface Folk {
  name: string;
  role: string;
  /** What they say when a visitor comes by. Someone who keeps a story needs none: talking to them opens it. */
  says?: string;
  /** The landmark they stand beside, counted from 0. */
  at?: number;
}

/** What a landmark stands for: a piece of real work, told as part of its world. */
export interface Story {
  /** The world's part. The people in it are invented. */
  tale: string;
  /** What was built and how it works. All of it is true. */
  work: string;
  /** What to call that part, where "How I built it" doesn't fit. */
  heading?: string;
  /** The way through it, in four steps: a few words that are painted on the chart beside the landmark, and what happens there. */
  steps: [name: string, what: string][];
  links?: Link[];
}

/** A landmark. */
export interface Spot {
  name: string;
  text?: string;
  story?: Story;
}

/** A valley, country or island on a world. */
export interface Place {
  key: string;
  name: string;
  kind: string;
  lat: number;
  lon: number;
  size: number;
  tint: string;
  lead: string;
  folk: Folk[];
  title?: string;
  stats?: Stat[];
  spots: Spot[];
  links?: Link[];
}

/** Anything in the list at the foot of the page: a world, the Sun or the black hole. */
export interface World {
  key: string;
  name: string;
  topic: string;
  word: string;
  color: string;
  lead: string;
  custom?: { word: string; means: string; text: string };
  places?: Place[];
  hero?: boolean;
  stats?: Stat[];
  links?: Link[];
  points?: string[];
  /** A label and its answer. One with an empty answer is left out. */
  facts?: [label: string, answer: string][];
  story?: Story;
}
/** A world that can be landed on. */
export type Land = World & { places: Place[] };

/** Something gravity acts on: position, velocity and acceleration. */
export interface Mover {
  r: Triple;
  v: Triple;
  a: Triple;
}

export interface Orbit {
  key: string;
  radius: number;
  orbit: number;
  ecc: number;
  inc: number;
  peri: number;
  phase: number;
  gm: number;
}
export type Body = Orbit & Mover;

/** Where a camera stands and what it looks at. */
export interface View {
  eye: THREE.Vector3;
  aim: THREE.Vector3;
}

export type Uniforms = Record<string, THREE.IUniform>;
export type Shaded<G extends THREE.BufferGeometry = THREE.BufferGeometry> = THREE.Mesh<G, THREE.ShaderMaterial>;
export type PathLine = THREE.Line<THREE.BufferGeometry, THREE.ShaderMaterial>;
