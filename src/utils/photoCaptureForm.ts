/** Same rules as SavePhotoCaptureScreen: split on comma or #. */
export function parseTagsFromRawText(raw: string): string[] {
  return raw
    .split(/[,#]/g)
    .map((t) => t.trim())
    .filter(Boolean);
}
