/** Curated named colors for local "database" comparison (no network). */
export interface NamedPaletteEntry {
  name: string;
  /** #RRGGBB uppercase */
  hex: string;
}

export const NAMED_PALETTE: NamedPaletteEntry[] = [
  { name: 'Crimson', hex: '#DC143C' },
  { name: 'Tomato', hex: '#FF6347' },
  { name: 'Coral', hex: '#FF7F50' },
  { name: 'Gold', hex: '#FFD700' },
  { name: 'Lemon Chiffon', hex: '#FFFACD' },
  { name: 'Forest Green', hex: '#228B22' },
  { name: 'Spring Green', hex: '#00FF7F' },
  { name: 'Teal', hex: '#008080' },
  { name: 'Turquoise', hex: '#40E0D0' },
  { name: 'Sky Blue', hex: '#87CEEB' },
  { name: 'Royal Blue', hex: '#4169E1' },
  { name: 'Navy', hex: '#000080' },
  { name: 'Indigo', hex: '#4B0082' },
  { name: 'Orchid', hex: '#DA70D6' },
  { name: 'Hot Pink', hex: '#FF69B4' },
  { name: 'Chocolate', hex: '#D2691E' },
  { name: 'Saddle Brown', hex: '#8B4513' },
  { name: 'Khaki', hex: '#F0E68C' },
  { name: 'Olive', hex: '#808000' },
  { name: 'Slate Gray', hex: '#708090' },
  { name: 'Silver', hex: '#C0C0C0' },
  { name: 'Gainsboro', hex: '#DCDCDC' },
  { name: 'White Smoke', hex: '#F5F5F5' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#000000' },
  { name: 'Charcoal', hex: '#36454F' },
  { name: 'Maroon', hex: '#800000' },
  { name: 'Orange Red', hex: '#FF4500' },
  { name: 'Amber', hex: '#FFBF00' },
  { name: 'Lime', hex: '#32CD32' },
  { name: 'Mint', hex: '#98FF98' },
  { name: 'Azure', hex: '#F0FFFF' },
  { name: 'Steel Blue', hex: '#4682B4' },
  { name: 'Plum', hex: '#DDA0DD' },
  { name: 'Beige', hex: '#F5F5DC' },
  { name: 'Tan', hex: '#D2B48C' },
  { name: 'Salmon', hex: '#FA8072' },
  { name: 'Peach Puff', hex: '#FFDAB9' },
];
