# Veo 360° Showroom Video Guide

`RealCarShowcase.tsx` already supports **drag-to-scrub 360° MP4 videos** on `/login` with seamless auto-loop, angle indicator (`0°–360°`), and graceful poster fallback.

This guide gives exact **Image-to-Video** prompts for **Google Veo 3** (Google AI Studio / Gemini / Flow) using the exact real photos already bundled in `frontend/public/images/cars/` so your custom 360° clips keep identical body panels, wheels, headlights, and paint.

---

## 1. BMW M4 Competition (G82 — Toronto Red)
- **Reference image:** `frontend/public/images/cars/bmw-m4.jpg`
- **Save output as:** `frontend/public/videos/bmw-m4-360.mp4`
- **Prompt:**
  > Ultra-photorealistic automotive studio cinematography, continuous slow 360-degree smooth orbital camera turntable moving horizontally around this exact Toronto Red BMW M4 Competition (G82) at fixed eye-level height and distance. Keep exact identical paint color, carbon roof, black forged Style 826M wheels, laser headlights, kidney grille, M4 interior bucket seats, and glass showroom reflections completely consistent without morphing. Soft controlled low-key studio lighting, natural dark shadows, subtle reflections gliding smoothly across metallic clearcoat, locked gimbal, 24fps, 4K film grain, no text, no logos added, no cuts.

## 2. Porsche 911 GT2 RS Clubsport
- **Reference image:** `frontend/public/images/cars/porsche-gt2rs.jpg`
- **Save output as:** `frontend/public/videos/porsche-gt2rs-360.mp4`
- **Prompt:**
  > Ultra-photorealistic showroom film, continuous slow 360-degree orbital camera circling smoothly around this exact white Porsche 911 GT2 RS Clubsport inside the dark tiled Porsche showroom. Keep exact identical yellow headlights, bronze center-lock wheels, red tow strap, rear wing, decals, and surrounding dark showroom geometry completely consistent with zero morphing. Moody low-key architectural lighting, realistic floor reflections, rock-steady motorized slider/gimbal motion, 24fps, crisp focus, no text overlays, no cuts.

## 3. Mercedes-Benz Studio Silhouette
- **Reference image:** `frontend/public/images/cars/mercedes-studio.jpg`
- **Save output as:** `frontend/public/videos/mercedes-studio-360.mp4`
- **Prompt:**
  > Ultra-photorealistic minimalist dark automotive photography studio, continuous slow 360-degree turntable orbit around this exact black Mercedes-Benz coupe silhouette on dark stone tiles. Keep pure black backdrop, crisp overhead white rim light tracing the roofline, chrome window trim, and silver alloy wheels completely consistent without morphing. Zero neon colors, deep controlled shadows, locked gimbal, 24fps, seamless loop feel, no text, no cuts.

---

## 4. Recommended Export / Compression Settings
For instant page load and silky frame-by-frame drag scrubbing, re-encode with dense keyframes (`-g 8`) and `faststart`:

```bash
ffmpeg -i input.mp4 -vf "scale=1280:-2" -c:v libx264 -crf 24 -g 8 -keyint_min 8 -an -movflags +faststart frontend/public/videos/bmw-m4-360.mp4
```

Then uncomment the matching `videoSrc` line in `frontend/src/pages/LoginPage.tsx`:

```ts
videoSrc: "/videos/bmw-m4-360.mp4",
```