# Visual & Animation Audit

## Stitch export (authoritative visual spec)
- Files supplied: `code.html` (one landing screen, Tailwind CDN), `DESIGN.md` (tokens), `screen.png`.
- Only ONE screen was exported: the landing page. The 7 dashboard modules have no Stitch design; they are
  built from the same tokens/components and are an extension, not a reproduction.
- Stitch images are hotlinked `lh3.googleusercontent.com` URLs (4 photos), hero/landmark. Not bundled.
- Fonts: Space Grotesk, Manrope, JetBrains Mono, Material Symbols Outlined.
- `DESIGN.md` prose (chartreuse #D4F435, base #080808) differs slightly from the `code.html` Tailwind config
  (primary-container #d1f031, surface-container-lowest #0d0e11). `code.html` is what the screen actually renders, so it wins.

## Reference site (21st.dev template -> live preview at ave-engineers.vercel.app, "Northline Studio")
- The 21st.dev page is a paid listing; only the public live preview was inspected. No template source was obtained.
- NO `<canvas>`, NO WebGL, NO Three.js, NO GSAP/Lenis globals. It is DOM + CSS + scroll-linked transforms.
  (Fonts: Archivo + Geist Mono.) The brief's "3D" is NOT present in the reference.
- Sections: visual-portal, services, portfolio, spotlight, journey, leadership, contact.
- Observed behaviors:
  - Nav pill + CTA slide in on load (`nav-in`); hero headline lines reveal with a rule (`hx-in`, `hx-rule`, `hx-fade`),
    lime period, curved lime glow arc behind hero.
  - Scroll-scrubbed image block with outlined "LEGACY" text over a building photo.
  - Word-by-word scroll fade-in for statement headings ("Four disciplines. One system.").
  - Services: isometric SVG wireframe cards with looping micro-animations (`svc-dash-move`, `svc-spin`, `svc-blink`, `svc-float`, `svc-pulse`).
  - Portfolio: sticky stacked cards (`.stack-card`, 65vh/80vh) that pile up on scroll with large ghost index numbers (01/02).
  - Spotlight: 100svh sticky pinned section, metric card (96%) with headline lines revealing as you scroll.
  - Journey: horizontal timeline with dots on a lime line, items revealed progressively (pinned sticky).
  - Contact: blinking caret (`cf-blink`), pill CTA.
- Not verified: mobile behavior, pointer/hover specifics, exact easings/timings.
