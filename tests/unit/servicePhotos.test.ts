import { describe, expect, it } from "vitest";
import {
  pickServicePhotos,
  type Photo,
  type PhotoCard,
} from "../../lib/site/servicePhotos";

const card = (id: string, slug: string, video: string | null = null): PhotoCard => ({
  id,
  title: `Project ${id}`,
  category_slug: slug,
  category_name: slug,
  video_url: video,
});
const ph = (project: string, id: string, w = 1000, h = 1250, alt = ""): Photo => ({
  project_id: project,
  cloudinary_public_id: id,
  width: w,
  height: h,
  alt_text: alt,
});

const WANTS = [
  { key: "wedding", match: /wedd/ },
  { key: "debut", match: /debut|birthday/ },
  { key: "corporate", match: /corporate/ },
  { key: "concert", match: /concert/ },
  { key: "combo", match: null },
];

describe("pickServicePhotos", () => {
  const cards = [
    card("w", "wedding"),
    card("d", "debut-birthday"),
    card("c", "corporate-event"),
    card("v", "wedding", "https://youtu.be/x"),
  ];
  const imgs = {
    w: [ph("w", "w0"), ph("w", "w1"), ph("w", "w2")],
    d: [ph("d", "d0")],
    c: [ph("c", "c0"), ph("c", "c1")],
    v: [ph("v", "v0"), ph("v", "v1")],
  };

  it("never reuses an exhibition photo", () => {
    const r = pickServicePhotos(cards, imgs, ["w0", "d0", "c0"], WANTS);
    expect(r.wedding?.publicId).not.toBe("w0");
    expect(r.debut).toBeNull(); // the only debut photo is in the exhibition
    expect(r.corporate?.publicId).toBe("c1");
  });

  it("never shows one photo twice and keeps each service in its own category", () => {
    const r = pickServicePhotos(cards, imgs, [], WANTS);
    const ids = Object.values(r)
      .filter(Boolean)
      .map((p) => p!.publicId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(["w0", "w1", "w2", "v0", "v1"]).toContain(r.wedding!.publicId);
    expect(["c0", "c1"]).toContain(r.corporate!.publicId);
  });

  it("leaves a service empty when its category has no photo (no concert here)", () => {
    expect(pickServicePhotos(cards, imgs, [], WANTS).concert).toBeNull();
  });

  it("Photo + Video prefers a project that has a video", () => {
    const r = pickServicePhotos(cards, imgs, [], [
      { key: "combo", match: null },
    ]);
    expect(["v0", "v1"]).toContain(r.combo!.publicId);
  });

  it("prefers the photo closest to the 4:5 frame and avoids panoramas", () => {
    const r = pickServicePhotos(
      [card("w", "wedding")],
      { w: [ph("w", "pano", 4000, 1000), ph("w", "wide", 1600, 1067), ph("w", "port", 1000, 1300)] },
      [],
      [{ key: "wedding", match: /wedd/ }],
    );
    expect(r.wedding!.publicId).toBe("port");
  });

  it("falls back to the project and category name for the alt text", () => {
    const r = pickServicePhotos(cards, imgs, [], [{ key: "corporate", match: /corporate/ }]);
    expect(r.corporate!.alt).toBe("Project c, corporate-event");
  });
});
