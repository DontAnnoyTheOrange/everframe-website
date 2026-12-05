// Picks the photograph shown next to each service on the home page so that it is NEVER one of the photos
// already shown in "The exhibition" (or one already used by another service). Pure and deterministic, so it
// is easy to test: it only works with the portfolio data it is given and never invents a picture.

export type PhotoCard = {
  id: string;
  title: string;
  category_slug: string;
  category_name: string;
  video_url: string | null;
};

export type Photo = {
  project_id: string;
  cloudinary_public_id: string;
  width: number;
  height: number;
  alt_text: string;
};

export type ServicePick = {
  publicId: string;
  width: number;
  height: number;
  alt: string;
};

// What each service looks for. `match` is tested against the portfolio category slug; a service without
// `match` (Photo + Video) may use any category but prefers projects that include a video.
export type ServiceWant = { key: string; match: RegExp | null };

// The service photo frame is 4:5 portrait, so photos close to that shape crop the least.
const TARGET = 0.8;

function score(p: Photo, hasVideo: boolean): number {
  const ratio = p.width > 0 && p.height > 0 ? p.width / p.height : 1;
  const shape = Math.abs(Math.log(ratio / TARGET));
  // Extremely wide or tall photos (panoramas) would lose their subject in the crop.
  const extreme = ratio > 2 || ratio < 0.45 ? 5 : 0;
  return shape + extreme - (hasVideo ? 0.75 : 0);
}

/**
 * @param cards         published projects
 * @param imagesByProject every photo of each project (project id -> photos, in the admin's order)
 * @param exhibitIds    Cloudinary ids already shown in the exhibition; never reused here
 * @param wants         the services, in the order they should choose (earlier ones choose first)
 * @returns service key -> photo, or null when the category has no other photo (the page then shows "Photos coming soon")
 */
export function pickServicePhotos(
  cards: PhotoCard[],
  imagesByProject: Record<string, Photo[]>,
  exhibitIds: Iterable<string>,
  wants: ServiceWant[],
): Record<string, ServicePick | null> {
  const used = new Set<string>(exhibitIds);
  const out: Record<string, ServicePick | null> = {};
  for (const w of wants) {
    let best: { score: number; order: number; card: PhotoCard; photo: Photo } | null =
      null;
    let order = 0;
    for (const card of cards) {
      if (w.match && !w.match.test(card.category_slug)) continue;
      for (const photo of imagesByProject[card.id] ?? []) {
        order += 1;
        if (!photo.cloudinary_public_id || used.has(photo.cloudinary_public_id))
          continue;
        const s = score(photo, !w.match && !!card.video_url);
        if (!best || s < best.score - 1e-9) best = { score: s, order, card, photo };
      }
    }
    if (best) {
      used.add(best.photo.cloudinary_public_id);
      out[w.key] = {
        publicId: best.photo.cloudinary_public_id,
        width: best.photo.width,
        height: best.photo.height,
        alt:
          best.photo.alt_text || `${best.card.title}, ${best.card.category_name}`,
      };
    } else out[w.key] = null;
  }
  return out;
}