"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

// The story between two chapters of the home page:
//   The exhibition  ->  a camera rises  ->  it turns  ->  its flash fires (shutter light)  ->  Meet the photographer.
//
// Same idea as the mascot on ianvergara.dev: ONE character that is driven by how far you have scrolled. Here the
// character is the Everframe camera. Scrolling down plays the story, scrolling up plays it backwards, and it
// stops where you stop.
//
// How it works (no scroll-jacking, nothing is "pinned" by a script):
//   - The "runway" is simply a tall block of ordinary page. Inside it the "stage" uses CSS `position: sticky`,
//     so the camera stays centred on screen while you scroll normally through the runway, and the page
//     carries on afterwards. The wheel, touch and keyboard scrolling are never intercepted.
//   - One GSAP ScrollTrigger timeline, scrubbed to the scroll position, moves the camera through four moments:
//       1. RISE    the camera comes up from below the screen
//       2. TURN    one full, smooth turn
//       3. FLASH   the bulb lights (second picture), a glow grows, the camera comes forward and a white light
//                  opens from the bulb until it fills the screen
//       4. REVEAL  the light fades while the next chapter rises into view; its picture opens like a lens iris
//                  and its text rises ([data-reveal] elements in the next chapter)
// Phones get a shorter runway and a softer flash. With "reduce motion" the whole camera scene is left out and
// the next chapter is simply there. Without JavaScript the scene is hidden for the same reason.

// Where the flash bulb sits inside the camera picture (fractions of its width and height).
const BULB = { x: 0.31, y: 0.17 };

export default function ChapterTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const runway = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const say = useRef<HTMLParagraphElement>(null);
  const flash = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const rw = runway.current;
    const st = stage.current;
    const c = cam.current;
    const on = lit.current;
    const gl = glow.current;
    const sy = say.current;
    const fl = flash.current;
    if (!el || !rw || !st || !c || !on || !gl || !sy || !fl) return;
    const mm = gsap.matchMedia(el);

    const build = (opts: { growth: number; peak: number; fade: number }) => {
      const vh = () => window.innerHeight;
      // Scroll distances: the camera scene lasts as long as the sticky stage is visible, then the light fades
      // while the next chapter rises (a further 65% of a screen).
      const d1 = () => Math.max(rw.offsetHeight - vh(), 1);
      const d2 = () => vh() * opts.fade;
      const P = d1() / (d1() + d2()); // the share of the timeline used by the camera scene
      const f = (x: number) => x * P;

      // Where the light starts: the flash bulb, once the camera has come forward.
      const origin = () => {
        // Layout position of the camera inside the stage (unaffected by its animation), then the bulb's
        // place once the camera has grown. The stage's top is the screen's top while the flash fires.
        const cx = c.offsetLeft + c.offsetWidth / 2 + (BULB.x - 0.5) * c.offsetWidth * opts.growth;
        const cy = c.offsetTop + c.offsetHeight / 2 + (BULB.y - 0.5) * c.offsetHeight * opts.growth;
        const reach =
          Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, vh())) + 40;
        return { cx, cy, reach };
      };
      const circle = (full: boolean) => () => {
        const o = origin();
        return `circle(${full ? Math.round(o.reach) : 0}px at ${Math.round(o.cx)}px ${Math.round(o.cy)}px)`;
      };

      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: rw,
          start: "top top",
          end: () => `+=${Math.round(d1() + d2())}`,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });

      // 1. RISE: up from below the screen, growing to full size.
      tl.fromTo(
        c,
        { y: () => vh() * 0.7, scale: 0.78, rotation: 0 },
        { y: 0, scale: 1, duration: f(0.26), ease: "power2.out" },
        0,
      ).fromTo(c, { autoAlpha: 0 }, { autoAlpha: 1, duration: f(0.05) }, 0);

      // "Say cheese!" above the camera: the two words come in with the rise ("cheese!" a beat after "Say"),
      // glow brass when the bulb lights, and are gone before the light fills the screen.
      const words = sy.querySelectorAll<HTMLElement>("[data-word]");
      tl.fromTo(
        words,
        { autoAlpha: 0, y: 28 },
        { autoAlpha: 1, y: 0, duration: f(0.14), ease: "power2.out", stagger: f(0.07) },
        f(0.1),
      )
        .to(words, { color: "#c9a24b", scale: 1.06, duration: f(0.05) }, f(0.62))
        .to(sy, { autoAlpha: 0, y: -24, duration: f(0.1), ease: "power1.in" }, f(0.8));

      // 2. TURN: one full turn, with a small swell in the middle of it.
      tl.to(c, { rotation: 360, duration: f(0.3), ease: "power2.inOut" }, f(0.28))
        .to(c, { scale: 1.1, duration: f(0.15), ease: "sine.inOut" }, f(0.28))
        .to(c, { scale: 1, duration: f(0.15), ease: "sine.inOut" }, f(0.43));

      // 3. FLASH: the bulb lights and glows, the camera comes forward, the light opens from the bulb.
      tl.fromTo(on, { autoAlpha: 0 }, { autoAlpha: 1, duration: f(0.04) }, f(0.62))
        .fromTo(
          gl,
          { autoAlpha: 0, scale: 0.2 },
          { autoAlpha: 1, scale: 3.2, duration: f(0.14), ease: "power2.out" },
          f(0.62),
        )
        .to(c, { scale: opts.growth, duration: f(0.3), ease: "power2.in" }, f(0.7))
        // The light is solid white from the first moment, and opens from the bulb like an iris.
        .fromTo(fl, { autoAlpha: 0 }, { autoAlpha: opts.peak, duration: f(0.02) }, f(0.72))
        .fromTo(
          fl,
          { clipPath: circle(false) },
          { clipPath: circle(true), duration: f(0.28), ease: "power2.in" },
          f(0.72),
        )
        .to(c, { autoAlpha: 0, duration: f(0.04) }, f(0.96));

      // 4. REVEAL: the light fades while the next chapter rises into view.
      tl.to(fl, { autoAlpha: 0, duration: 1 - P, ease: "power2.out" }, P);

      // The next chapter opens as the light clears.
      const targets = Array.from(
        el.querySelectorAll<HTMLElement>("[data-reveal]"),
      );
      targets.forEach((t, i) => {
        const photo = t.dataset.reveal === "photo";
        gsap.fromTo(
          t,
          photo
            ? { clipPath: "circle(46% at 50% 50%)", opacity: 0, y: 40 }
            : { opacity: 0, y: 48 },
          {
            clipPath: photo ? "circle(78% at 50% 50%)" : undefined,
            opacity: 1,
            y: 0,
            ease: "none",
            immediateRender: true,
            scrollTrigger: {
              trigger: t,
              // Opens while the light is still fading (the light clears when the chapter's top reaches 35%).
              start: `top ${(photo ? 112 : 106) - Math.min(i, 4) * 3}%`,
              end: `top ${60 - Math.min(i, 4) * 3}%`,
              scrub: 0.4,
              invalidateOnRefresh: true,
              // Once opened the circle clip is dropped, so nothing can ever stay cut off.
              onLeave: () => {
                if (photo) t.style.clipPath = "none";
              },
              onEnterBack: () => {
                if (photo) t.style.clipPath = "";
              },
            },
          },
        );
      });
    };

    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () =>
      build({ growth: 1.22, peak: 1, fade: 0.65 }),
    );
    mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () =>
      build({ growth: 1.18, peak: 0.92, fade: 0.55 }),
    );

    return () => mm.revert();
  }, []);

  return (
    <div ref={root} id="chapter">
      <noscript>
        <style>{`.ef-runway,.ef-flash{display:none!important}`}</style>
      </noscript>

      {/* The runway: ordinary page height. The stage inside it stays on screen (CSS sticky) while you scroll. */}
      <div
        ref={runway}
        aria-hidden="true"
        className="ef-runway pointer-events-none relative h-[320svh] lg:h-[380svh] motion-reduce:hidden"
      >
        <div
          ref={stage}
          className="sticky top-0 flex h-svh flex-col items-center justify-center overflow-hidden pt-20 [--cw:min(66vw,20rem,calc((100svh-11rem)/1.3))] lg:[--cw:min(28vw,21rem,calc((100svh-11rem)/1.3))]"
        >
          {/* The text and the camera are one group, centred below the menu bar. The camera's width (--cw) also
              shrinks on short screens so the whole group always fits. The gap leaves room for the camera's
              turn (its corners swing about a quarter of its width past its edge). */}
          <p
            ref={say}
            className="text-bone relative mb-[calc(var(--cw)*0.3)] w-max text-center font-serif text-4xl leading-none md:text-5xl lg:text-6xl"
          >
            <span data-word className="invisible inline-block opacity-0">
              Say
            </span>{" "}
            <span data-word className="invisible inline-block opacity-0">
              cheese!
            </span>
          </p>
          <div
            ref={cam}
            className="invisible relative aspect-[377/289] w-[var(--cw)] opacity-0 will-change-transform"
          >
            {/* Bulb off */}
            <Image
              src="/camera/camera-flash-off.webp"
              alt=""
              fill
              sizes="(min-width: 1024px) 21rem, 66vw"
              className="object-contain"
              draggable={false}
            />
            {/* Bulb on: fades in when the flash is about to fire */}
            <div ref={lit} className="invisible absolute inset-0 opacity-0">
              <Image
                src="/camera/camera-flash-on.webp"
                alt=""
                fill
                sizes="(min-width: 1024px) 21rem, 66vw"
                className="object-contain"
                draggable={false}
              />
            </div>
            {/* The glow around the bulb */}
            <div
              ref={glow}
              className="invisible absolute aspect-square w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
              style={{
                left: `${BULB.x * 100}%`,
                top: `${BULB.y * 100}%`,
                background:
                  "radial-gradient(circle, rgba(255,246,214,0.95) 0%, rgba(255,214,120,0.55) 34%, rgba(255,190,80,0) 70%)",
              }}
            />
          </div>
        </div>
      </div>

      {/* The shutter light: a white layer over the whole screen that the pointer passes straight through.
          It opens as a circle from the bulb (clip-path), so it never needs a huge scaled image. */}
      <div
        ref={flash}
        aria-hidden="true"
        className="ef-flash pointer-events-none invisible fixed inset-0 z-[90] opacity-0 motion-reduce:hidden"
        style={{ background: "#fffdf6", clipPath: "circle(0px at 50% 50%)" }}
      />

      {children}
    </div>
  );
}