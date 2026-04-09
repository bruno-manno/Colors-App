export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface ColorSample extends Rgb {
  hex: string;
  /** Present for palette / database-backed samples */
  name?: string;
}

