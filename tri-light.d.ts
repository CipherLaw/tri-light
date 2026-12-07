/** tri-light: a theme switch that follows the device, with light, dark and high contrast. */
export type TriLightChoice = 'system' | 'light' | 'dark';

export interface TriLightState {
  /** What the visitor picked. "system" follows the device. */
  choice: TriLightChoice;
  /** The theme showing now. */
  theme: 'light' | 'dark';
  /** Whether high contrast is on. */
  contrast: 'more' | 'normal';
}

export interface TriLightChange extends TriLightState {
  /** What caused the change. */
  source: 'user' | 'script' | 'device' | 'tabs';
}

export interface TriLight {
  readonly version: string;
  get(): TriLightState;
  set(choice: TriLightChoice): void;
  /** true or false is a pick; null goes back to following the device. */
  setContrast(more: boolean | null): void;
  /** Calls back on every change. Returns a function that stops it. */
  onChange(listener: (now: TriLightChange) => void): () => void;
  /** Fills any empty element marked data-tri-light with the four buttons. */
  mount(): void;
}

declare global {
  interface Window {
    triLight: TriLight;
  }
  interface DocumentEventMap {
    'tri-light:change': CustomEvent<TriLightChange>;
  }
}

export {};
