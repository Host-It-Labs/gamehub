export type MobilePlatform = 'ios' | 'android' | 'other';

/** iPadOS can identify itself as a Mac while reporting touch support. */
export function mobilePlatform(userAgent: string, platform: string, touches: number): MobilePlatform {
  if (/iPad|iPhone|iPod/i.test(userAgent) || (platform === 'MacIntel' && touches > 1)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'other';
}
