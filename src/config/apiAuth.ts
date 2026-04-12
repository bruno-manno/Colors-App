/** Headers for routes protected by server `API_KEY` (Bearer token). */
export function getApiAuthHeaders(): Record<string, string> {
  const key = process.env.EXPO_PUBLIC_API_KEY?.trim();
  if (!key) return {};
  return { Authorization: `Bearer ${key}` };
}
