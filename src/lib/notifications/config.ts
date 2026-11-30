export type VapidConfig = {
  publicKey: string;
  privateKey: string;
  // mailto: or https: contact that push services require.
  subject: string;
};

// Null when any value is missing or the subject is not mailto:/https:; then
// /ajustes says notifications are not configured and nothing is sent.
export function readVapidConfig(
  env: Record<string, string | undefined> = process.env
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  if (!/^(mailto:|https:\/\/)/.test(subject)) return null;
  return { publicKey, privateKey, subject };
}
