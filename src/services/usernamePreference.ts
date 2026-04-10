import * as FileSystem from 'expo-file-system/legacy';

const FILENAME = 'photo_log_username.txt';

function path(): string {
  const base = FileSystem.documentDirectory;
  if (!base) return '';
  return `${base}${FILENAME}`;
}

export async function loadSavedUsername(): Promise<string> {
  const p = path();
  if (!p) return '';
  try {
    const info = await FileSystem.getInfoAsync(p);
    if (!info.exists) return '';
    const text = await FileSystem.readAsStringAsync(p);
    return text.trim();
  } catch {
    return '';
  }
}

export async function saveUsernamePreference(username: string): Promise<void> {
  const p = path();
  if (!p) return;
  await FileSystem.writeAsStringAsync(p, username.trim(), {});
}
