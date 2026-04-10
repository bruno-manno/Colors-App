export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Canonical color for sources, matching, and navigation params. */
export interface Color extends Rgb {
  hex?: string;
  name?: string;
}

/** Sample with guaranteed hex (confirmed picks, UI). */
export interface ColorSample extends Color {
  hex: string;
}
