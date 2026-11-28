const IMAGEKIT_HOST = 'ik.imagekit.io';

/** Vrai pour une image servie par ImageKit, qui sait la redimensionner à la volée. */
export function isImageKit(src: string): boolean {
  return src.startsWith(`https://${IMAGEKIT_HOST}/`);
}

/**
 * URL ImageKit réduite à `width` pixels de large, jamais agrandie au-delà de l'original
 * (`c-at_max`). ImageKit choisit déjà le format (WebP, AVIF) selon le navigateur.
 */
export function imageKitWidth(src: string, width: number): string {
  if (!isImageKit(src)) {
    return src;
  }
  const separator = src.includes('?') ? '&' : '?';
  return `${src}${separator}tr=w-${Math.round(width)},c-at_max`;
}
