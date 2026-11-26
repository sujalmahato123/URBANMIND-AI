"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";

const Z_FAR = -2400;
const Z_NEAR = 780;
const RANGE = Z_NEAR - Z_FAR;
const DURATION = 16;
const FADE_IN = 0.06;
const FADE_OUT = 0.04;

const css = `
.endless-root,
.endless-root *,
.endless-root *::before,
.endless-root *::after {
  box-sizing: border-box;
}

.endless-root {
  position: relative;
  width: 100%;
  overflow: hidden;
  background-color: rgb(var(--c-surface-container-lowest));
  color: rgb(var(--c-primary));
  user-select: none;
}

.endless-root .endless-scene {
  position: absolute;
  inset: 0;
  pointer-events: none;
  -webkit-perspective: 1100px;
  perspective: 1100px;
  -webkit-perspective-origin: 50% 50%;
  perspective-origin: 50% 50%;
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
}

.endless-root .endless-world {
  position: absolute;
  inset: 0;
  -webkit-transform: translate3d(0, 0, 0);
  transform: translate3d(0, 0, 0);
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
}

.endless-root .endless-plane {
  position: absolute;
  top: 50%;
  left: 50%;
  border-radius: 14px;
  overflow: hidden;
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
  transform-origin: 50% 50%;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  will-change: transform;
}

.endless-root .endless-plane img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
  -webkit-transform: translateZ(0);
  transform: translateZ(0);
}

.endless-root .endless-content {
  position: relative;
  z-index: 50;
  height: 100%;
}

/* Calmer on phones so the copy stays readable over the images. */
@media (max-width: 767px) {
  .endless-root .endless-scene {
    opacity: 0.45;
  }
}

/* iOS WebKit flattens nested 3D when an ancestor uses overflow: hidden. */
@supports (-webkit-touch-callout: none) {
  .endless-root {
    overflow: visible;
    -webkit-clip-path: inset(0);
    clip-path: inset(0);
  }
}
`;

function opacityForProgress(progress: number) {
  if (progress < FADE_IN) return Math.max(0, progress / FADE_IN);
  if (progress > 1 - FADE_OUT) return Math.max(0, (1 - progress) / FADE_OUT);
  return 1;
}

function getLayout() {
  const width = window.innerWidth;
  const planeW = width < 768 ? Math.min(width * 0.26, 200) : Math.min(width * 0.26, 440);
  return {
    planeW,
    planeH: planeW * (4 / 3),
    offsetX: width * 0.33,
    angle: 24,
  };
}

interface EndlessProps {
  images: string[];
  className?: string;
  label?: string;
  children?: ReactNode;
}

export default function Endless({ images, className = "h-screen", label = "Endless 3D image corridor", children }: EndlessProps) {
  const rootRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const total = images.length;

  useEffect(() => {
    const world = worldRef.current;
    if (!world || total === 0) return;

    const planes = Array.from(world.querySelectorAll<HTMLElement>(".endless-plane"));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tweens: gsap.core.Tween[] = [];

    gsap.set(world, { force3D: true });

    const applyLayout = () => {
      const { planeW, planeH, offsetX, angle } = getLayout();
      planes.forEach((plane, index) => {
        const isLeft = index % 2 === 0;
        plane.style.width = `${planeW}px`;
        plane.style.height = `${planeH}px`;
        gsap.set(plane, {
          xPercent: -50,
          yPercent: -50,
          x: isLeft ? -offsetX : offsetX,
          y: 0,
          rotationY: isLeft ? angle : -angle,
          force3D: true,
        });
      });
    };

    applyLayout();

    planes.forEach((plane, index) => {
      const img = plane.querySelector("img") as HTMLImageElement;
      const startProgress = index / total;

      gsap.set(plane, { z: Z_FAR + startProgress * RANGE });
      img.style.opacity = String(opacityForProgress(startProgress));
      plane.style.zIndex = String(Math.round(startProgress * 1000));

      if (reduceMotion) return;

      const tween = gsap.fromTo(
        plane,
        { z: Z_FAR },
        {
          z: Z_NEAR,
          duration: DURATION,
          ease: "none",
          repeat: -1,
          immediateRender: false,
          onUpdate() {
            const progress = this.progress();
            img.style.opacity = String(opacityForProgress(progress));
            plane.style.zIndex = String(Math.round(progress * 1000));
          },
        },
      );

      tween.progress(startProgress);
      tweens.push(tween);
    });

    // Stop animating while the hero is off-screen.
    const io = new IntersectionObserver(([entry]) => {
      tweens.forEach((t) => (entry.isIntersecting ? t.resume() : t.pause()));
    });
    if (rootRef.current) io.observe(rootRef.current);

    window.addEventListener("resize", applyLayout);

    return () => {
      io.disconnect();
      window.removeEventListener("resize", applyLayout);
      tweens.forEach((tween) => tween.kill());
      gsap.killTweensOf(planes);
    };
  }, [total]);

  return (
    <section ref={rootRef} className={`endless-root ${className}`} aria-label={label}>
      <style>{css}</style>
      <div className="endless-scene" aria-hidden="true">
        <div className="endless-world" ref={worldRef}>
          {images.map((url, i) => (
            <div className="endless-plane" key={`${url}-${i}`}>
              <img src={url} alt="" loading={i < 4 ? "eager" : "lazy"} decoding="async" />
            </div>
          ))}
        </div>
      </div>
      <div className="endless-content">{children}</div>
    </section>
  );
}
export { Endless as Component };
