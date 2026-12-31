# Changelog

## [3.5.0] - 2026-12-31
### Added
- **Hypercar Dyno Studio 3D Stage (`JetBlackHero3D.tsx` + `jetBlackShaders.ts`)**: orbiting CNC gyroscope ring with Cherry Red active sector arcs, volumetric brake-dust spark particles erupting off the caliper exit arc during `RPM Heat`, sweeping radial dyno radar floor shader with 72-step degree calibration ticks, dual-zone thermal bloom, and breathing rim lighting.
- **Live Simulated Dyno Telemetry HUD (`DYNO SIM`)**: throttled 10Hz readout synced directly to rotor angular velocity and thermal state (`RPM`, `°C`, `N·m` Load) on both `/login` and Dashboard hero, plus keyboard shortcuts (`1`–`4` camera presets, `Space` spin toggle, `H` RPM Heat toggle).
- Animated **Cherry laser scanline** (`.cherry-scanline`), precision corner crosshair brackets (`.hud-bracket`), and proportional **DB latency health bars** on the Multi-Database Cluster ribbon.

### Changed
- Unified `DatabaseClusterDetail` card icons and `WorkshopWidgets` occupied-bay accent bars from rainbow/orange hues to the Jet Black + Smoke Grey + Cherry Red system.
- Updated `/login` header badge to `V3.5 · DYNO STUDIO` and bumped backend version to `3.5.0`.

## [3.4.0] - 2026-12-31
### Added
- **Smooth 3D Camera Focus Presets** (`Overview`, `Caliper`, `Hub`, `Vanes`) in `JetBlackHero3D.tsx`, `LoginPage.tsx`, and `DashboardPage.tsx` with exponential damping, instant reduced-motion jump, and Framer Motion `layoutId` active pills.
- **Concentric Double-Bezel (Doppelrand)** machined hardware enclosures (`.bezel-shell` / `.bezel-core`) and **Button-in-Button** trailing circular icon CTAs (`.cta-icon-disc`) with custom `cubic-bezier(0.32, 0.72, 0, 1)` motion choreography.
- Fixed GPU-safe cinema micro film-grain overlay (`.grain-overlay`), WebGL loading spinner fade-out, and responsive DPR cap (`<= 1.5` mobile, `<= 2.0` desktop).

### Changed
- Cleaned legacy unused cyan/emerald/copper CSS rules from `index.css` and aligned `TiltCard3D` glow + reduced-motion support with the Cherry Red design system.
- Switched root shell heights to `min-h-[100dvh]` for iOS Safari stability and bumped `/login` badge to `V3.4 · STUDIO 3D`.

## [3.3.0] - 2026-12-31
### Added
- Customer-scoped `GET /api/v1/analytics/dashboard` privacy guard so customer accounts only view their own vehicles, orders, invoices, reminders, and fuel spend.
- Cross-database Work Order search (order #, complaint, customer name, vehicle plate/make/model), priority filter, and `invoice_id` field linking directly to `/invoices/:id`.
- HTML5 drag-and-drop on the Work Order Kanban board with valid state-machine drop targets, loading skeletons, dedicated **Save Details** (mechanic/bay/priority/promised date/diagnosis), and **Cancel Job** confirmation dialog.
- `GET /api/v1/parts/export/csv` inventory CSV export, category filter, Edit Part modal, and 4-KPI summary strips on both **Parts Inventory** and **Invoices & GST Billing** (plus invoice `?search=`).
- Compact interactive 3D brake controls (spec swatches, Reset, Spin, RPM Heat) on the Dashboard hero, clickable KPI cards, and `Edit Service` modal + bay summary pills on **Services & Bays**.
- `webglcontextlost`/`restored` handling, branded WebGL fallback, tab/viewport render pause (`visibilitychange` + `IntersectionObserver`), and `prefers-reduced-motion` support in `JetBlackHero3D`.

### Fixed
- Fixed stuck service bay status when reassigning or clearing a work order's bay (`previous_bay_id` sync in `work_order_service.py`).
- Locked line-item add/remove mutations on invoiced work orders so invoice totals cannot drift from job card items.
- Fixed legacy cyan-emerald Kanban/List toggle button colors to match the v3 Cherry Red design system.
- Fixed squished `Bay Load` donut chart grid and truncated 6-column KPI labels on Dashboard, plus sidebar subtitle truncation.
- Added proper error/retry states to `PrintableInvoicePage`, error toasts to `ServicesBaysPage` and `MaintenanceFuelPage`, wired the **Dismiss** action on reminders, and guarded `AnalyticsAuditPage` for non-staff roles.
- Reflected real degraded/offline API status in `AppShell` cluster health badges instead of keeping stale green indicators.

## [3.2.0] - 2026-12-30
### Added
- Procedural CAD-grade **3D Carbon-Ceramic Brake Rotor & 6-Piston Monobloc Caliper** (`buildBrakeAssembly.ts` + `brakeTextures.ts`): two-piece vented disc with explicit front/rear cooling gap geometry, 36 internal directional cooling vanes, 60 chamfered cross-drilled bores aligned midway between 10 curved J-slots on both faces, lathe-turned anisotropic brushed + roughness canvas maps, CNC-fluted center hat, 10 floating titanium H-bobbins, 5 pin-drive dowels, etched center-lock nut, and a machined rear wheel-bearing hub flange with braided brake hose + junction block.
- Sculpted 6-piston monobloc caliper with open top bridge windows revealing sintered brake pads & stainless retaining pins, protruding hex bridge bolts, bleed nipple, recessed piston rings, and curved `AUTOPULSE · 6-PISTON` wordmark decal.
- 3 interactive brake specs (`Cherry Ceramic`, `Smoke Track`, `Obsidian Spec`), `Spin` rotation toggle, and `RPM Heat` high-speed thermal glow mode synchronized with the matte Jet-Black radial dyno torque-ring floor (`jetBlackShaders.ts`).

### Changed
- Replaced the abstract orbital/ferrofluid hero in `JetBlackHero3D.tsx`, `LoginPage.tsx`, and `DashboardPage.tsx` with the automotive 3D brake assembly, broad sweeping smoke-grey lighting rig, low cherry studio bounce (zero hub hotspot), and balanced framing between the headline and Sign In card.
- Updated `/login` header badge to `V3.2 · MULTI-DB` and refreshed `README.md` visual credits.

## [3.1.0] - 2026-12-30
### Changed
- Upgraded `JetBlackHero3D` from a rigid torus-knot to a real-time **GLSL liquid ferrofluid / molten mercury orb** (`jetBlackShaders.ts`) with domain-warped 3D simplex noise, analytic finite-difference normals, procedural studio softbox ribbons, flowing subsurface cherry veins, magnetic pointer swell, and synchronized concentric ripple floor.
- Added smooth color/material lerping across 3 liquid finishes (`Liquid Obsidian`, `Smoke Mercury`, `Cherry Ferrofluid`) and an interactive `Surge` energy toggle in the `/login` dock.

## [3.0.0] - 2026-12-30
### Added
- Replaced heavy vehicle 3D models/photos with an instant-load **Jet Black + Smoke Grey + Cherry Red** procedural 3D sculptural hero (`JetBlackHero3D.tsx` + `jetBlackShaders.ts`): twisted anodized torus-knot, beveled orbital tourbillon gyro rings, breathing GLSL Fresnel cherry core, hairline drafting floor with cherry bounce light, and drifting smoke/cherry motes.
- Added 3 interactive material finishes (`Jet Obsidian`, `Smoke Titanium`, `Cherry Velvet`), zoom/reset/rotate controls, and smooth pointer tilt tracking.
- Added `.btn-cherry` metallic sheen button system and unified Jet Black + Smoke Grey + Cherry Red theme tokens across `/login`, `AppShell`, `FluidBackdrop`, `DashboardPage`, `VehicleDetailPage`, and `AnalyticsAuditPage` charts.

### Removed
- Removed ~18 MB of unused car GLB/Draco/photo/video assets (`ferrari.glb`, `bmw_m4.glb`, `draco/`, `images/cars/`, `videos/garage-reveal.mp4`) and legacy car showcase components (`CarShowcase3D`, `RealCarShowcase`, `veo-360-prompts.md`) for blazing-fast builds and deploys.

## [2.2.0] - 2026-12-30
### Added
- True 60fps 360° interactive **Ferrari 458 Italia** 3D showroom (Draco-compressed 1.64 MB GLB from Three.js examples, CC BY 4.0 by vicent091036) with local Draco WASM decoder, 6 calibrated factory paints, satin forged gunmetal wheels, dark tailored cockpit, and grounded contact + ray-traced AO shadows.
- Dual-car switcher (Ferrari 458 / BMW M4) and top-right stage switcher (360° 3D / Real Photos / Film) on /login, defaulting to smooth 360° 3D orbit at up to 2.5× DPR.
- Extracted carMaterialSetup.ts module to keep CarShowcase3D.tsx clean and maintainable.

### Fixed
- Fixed TypeError: Cannot assign to read only property 'position' runtime crash on DirectionalLight initialization in CarShowcase3D.tsx.

## [2.1.0] - 2026-12-30
### Added
- Real DSLR showroom photography showcase on `/login` (Porsche 911 GT2 RS, BMW M4 Competition, Mercedes-Benz Studio) with crossfade, preloading, keyboard arrow navigation, subtle parallax, and `Low-key` / `Studio` tone control.
- Instant-load `Photo / 3D` view switcher on Dashboard and Vehicle Detail hero bays.
- Column sorting (`aria-sort`) and keyboard-accessible rows in `DataTable`, wired across Vehicles, Invoices, Inventory, and Audit Logs.
- Keyboard-navigable `CommandPalette` (`ArrowUp` / `ArrowDown` / `Enter`) with RBAC route filtering, icons, and quick actions (theme toggle, sign out).
- Dedicated `404` `NotFoundPage` and dynamic per-route browser document titles.
- Pre-paint theme initialization script and dynamic `meta[name="theme-color"]` sync, plus SEO/Open Graph metadata.
- HTTP security headers middleware (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and automated pytest coverage (`test_security_and_root.py`).
- Request timeout (`AbortController`) and friendly network error handling in the frontend API client.

### Changed
- Upgraded 3D BMW G82 M4 studio scene with low-key neutral lighting rig, 16-tap rotated Vogel-disk frosted concrete floor reflection, HDR spike clamp, and calibrated PBR materials.
- Replaced hardcoded dark Recharts tooltips across Dashboard, Analytics, and Vehicle Detail pages with theme-aware CSS variables.

### Fixed
- Restricted `/api/v1/system/databases` telemetry endpoint to workshop staff roles (`admin`, `advisor`, `mechanic`) and gated the Dashboard cluster fetch behind `isStaff`.
- Added retryable error states to Dashboard, Analytics, and Vehicle Detail pages and error toasts to Invoices and Inventory fetches.
- Added modal `aria-labelledby` wiring, skip-to-content link, Escape closing for mobile drawer, and `:focus-visible` keyboard outlines.

## [1.0.0] - 2026-12-29
### Added
- FastAPI v1 REST API with SQLAlchemy 2.0 ORM, SQLite default, and PostgreSQL compatibility.
- JWT authentication with bcrypt password hashing and 4-role RBAC (`admin`, `advisor`, `mechanic`, `customer`).
- Customers, vehicles, odometer validation, service catalog, and live workshop bay occupancy modules.
- Work order (job card) lifecycle with state machine transitions, labor/part line items, and automatic inventory stock sync.
- GST invoice generation (CGST 9% + SGST 9%), partial/full multi-mode payment tracking, and print-ready receipt view.
- Preventive maintenance schedules, service reminders, fuel efficiency (km/L) tracker, CSV exports, and audit logs.
- React 19 + TypeScript + Tailwind CSS v4 frontend with dark/light mode, Kanban board, Ctrl+K command palette, Recharts analytics, lazy-loaded routes, and vendor chunk splitting.
- Automated pytest suite, Dockerfiles, Docker Compose, GitHub Actions CI, startup scripts, and technical documentation.