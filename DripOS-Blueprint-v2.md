# DripOS — Production Architecture & Engineering Blueprint (v2)

> **Origin:** Evolved from the initial concept draft in [DripOS-App-BluePrint.txt](./DripOS-App-BluePrint.txt).  
> **Goal:** Build a fast, low-cost, reliable, personal AI wardrobe operating system (**MERN + React Native Expo + Multimodal LLMs**) engineered with production standards: strict type safety, deterministic LLM guardrails, zero-bottleneck media uploads, and measurable AI quality.

---

## 1. Key Upgrades Over the Initial Draft

| Area | Initial Draft | Industry-Standard v2 Upgrade |
| :--- | :--- | :--- |
| **Type & Schema Integrity** | Mismatched prompt fields vs. MongoDB schema | Single source of truth using **TypeScript + Zod** shared across Mobile, API, Mongoose, and LLM Structured Outputs |
| **AI Reliability** | Raw LLM text/JSON trusted directly | Native JSON Schema **Structured Outputs** + backend **Outfit Validator** (ID existence, slot rules, deduplication) |
| **Usage Tracking** | Ambiguous `pairedCount` | Split into `pairedCountSaved`, `wornCount`, `lastWornAt`, and item `status` (`active` / `laundry` / `archived`) |
| **Media Upload** | Upload images through Express server | **Client-side resize/compress** (`<= 1024px`, ~80–250 KB) -> **MongoDB `MediaAsset` binary collection** (separate from `ClothingItem` list queries) + thumbnail & async cutout |
| **Link Ingestion** | Fragile e-commerce HTML scraping | **Share Sheet first** (`expo-share-intent`), best-effort OG/JSON-LD metadata, and screenshot fallback |
| **Personalization** | Stateless one-shot stylist prompts | **Taste Feedback Loop** (thumbs up/down + saved outfits injected as few-shot preferences) |
| **Cost & Latency** | Send full wardrobe every request | MongoDB pre-filtering + compact item DTOs + cached **Gap Analysis** + fast/reasoning **Model Routing** |

---

## 2. System Architecture

### 2.1 High-Level Component Flow

```text
+-------------------------------------------------------------------+
|                   React Native App (Expo / TS)                    |
|  - Camera / Gallery / Share Sheet (expo-share-intent)             |
|  - Client Image Resize & JPEG/WebP Compression (<= 1024px)        |
|  - TanStack Query (cache/optimistic UI) + Zustand (filters)       |
+-------------------------------+-----------------------------------+
                                | Multipart / Compressed Upload
                                v
                  +-------------+-----------------+
                  |   Express API (Node.js / TS)  |
                  |  - Auth & Rate Limiting       |
                  |  - Zod Validation             |
                  |  - Media Streaming (/media/:id)|
                  |  - Stylist & Validator Engine |
                  +------+---------------+--------+
                         |               |
           +-------------+               v
           |                  +----------+--------+
           v                  |   MongoDB Atlas   |
+----------+-------------+    |  - MediaAsset     |
|  Async Job Pipeline    |    |  - ClothingItem   |
|  (In-process queue)    |    |  - Outfit         |
|  1. Vision Auto-Tag    |    |  - WearLog        |
|  2. Cutout & Thumbnail |    |  - GapReport      |
+----------+-------------+    +-------------------+
           |
           v
+----------+-------------+
|   AI Provider Layer    |
|  (Gemini / OpenAI)     |
|  - Flash: Vision Tags  |
|  - Pro/Flash: Stylist  |
+------------------------+
```

### 2.2 Recommended Monorepo Layout

```text
dripOS/
├── apps/
│   ├── mobile/                 # React Native (Expo Router, TypeScript)
│   │   ├── app/                # File-based routes (wardrobe, stylist, insights, item/[id])
│   │   ├── components/         # OutfitCollage, GarmentCard, TagEditor, FilterChips
│   │   ├── hooks/              # TanStack Query hooks + share-intent listener
│   │   └── lib/                # API client, image compressor, SecureStore auth
│   └── api/                    # Node.js + Express + TypeScript
│       ├── src/
│       │   ├── config/         # Env validation (Zod), DB, storage, AI config
│       │   ├── middleware/     # Auth, error handler, request logger, rate limit
│       │   ├── modules/
│       │   │   ├── media/      # Presigned URLs, thumbnail/cutout helpers
│       │   │   ├── items/      # Ingestion, URL metadata parser, CRUD, filters
│       │   │   ├── outfits/    # Generation, validation, deduplication, wear logs
│       │   │   ├── insights/   # Unpaired rescue, gap analysis, wardrobe stats
│       │   │   └── ai/         # Provider abstraction, prompts, structured schemas
│       │   ├── jobs/           # Async worker handlers (vision-tag, bg-remove)
│       │   └── server.ts
│       └── tests/              # Unit, integration (mongodb-memory-server), AI evals
├── packages/
│   └── shared/                 # Shared Zod schemas, TypeScript types, enums, constants
├── DripOS-App-BluePrint.txt    # Original concept draft
└── DripOS-Blueprint-v2.md      # This architecture specification
```

---

## 3. Tech Stack Specification

### 3.1 Mobile Frontend
- **Framework:** React Native targeting **Expo Go `58.0.5`** compatibility & **Expo Router** (TypeScript).
- **Modular Component Architecture (Strict Rule):** Follow clean React component composition—split UI into small, focused, reusable components (`GarmentCard`, `OutfitCollage`, `TagEditorModal`, `FilterChips`), custom hooks, and thin screen files. **Never** write monolithic 1,000–4,000+ line screen/component files.
- **State & Networking:**
  - `@tanstack/react-query` for caching, background refetches, pagination, and optimistic mutations (e.g., favoriting or marking an item in laundry).
  - `zustand` for ephemeral UI state (active stylist filters, collage builder state).
- **Media & Ingestion:**
  - `expo-image` for aggressive disk/memory caching in wardrobe grids and collages.
  - `expo-image-manipulator` to downscale images to max `1024px` (longest edge) and compress before upload—cutting upload time, storage, and Vision API cost by ~70–85%.
  - `expo-image-picker` / `expo-camera` for wardrobe capture.
  - `expo-share-intent` to receive product images and URLs directly from Myntra, Ajio, Zara, Amazon, etc.
  - `expo-secure-store` for storing auth tokens/secrets.

### 3.2 Backend API
- **Runtime:** Node.js (LTS 22+) + **Express** + **TypeScript**.
- **Validation:** **Zod** for request bodies, query params, environment variables, and AI JSON schema outputs.
- **Database:** **MongoDB Atlas / Local MongoDB** + **Mongoose** (strict TypeScript interfaces derived from Zod/schema).
- **Media Storage:** **MongoDB `MediaAsset` collection** storing client-compressed JPEG/WebP `Buffer`s (~80–250 KB full + ~20–35 KB thumbnail), separated from `ClothingItem` documents so wardrobe list queries stay fast and well within the 16 MB BSON limit. Served with immutable HTTP caching headers via `GET /api/v1/media/:id`.
- **Background Jobs:**
  - For a personal/single-tenant deployment: lightweight in-process async queue (`p-queue`) backed by an item `ingestion.state` field (`pending` -> `processing` -> `ready` | `failed`) so failed jobs can be retried on restart.
  - Scale-out path: swap to **BullMQ + Redis** behind the same job interface without changing route handlers.
- **Observability & Security:**
  - `pino` structured JSON logs with correlation `requestId`.
  - `helmet`, strict `cors`, `express-rate-limit` (especially on AI endpoints to cap accidental loops/spend).
  - Health probes: `GET /health/live` and `GET /health/ready` (verifies MongoDB + storage reachability).

### 3.3 AI Layer (Provider-Agnostic + Model Routing)
Define a clean `AIProvider` interface (`analyzeGarmentImage`, `generateOutfits`, `analyzeWardrobeGaps`):
- **Vision Tagging:** Fast multimodal model (`gemini-2.5-flash` or `gpt-4o-mini`) with **strict JSON Schema Structured Outputs**.
- **Outfit Generation & Gap Analysis:** Reasoning-capable model (`gemini-2.5-flash` with thinking budget or `gemini-2.5-pro`) using **text-only compact garment DTOs** (no image re-uploads).

---

## 4. Canonical Data Models (MongoDB + Shared Zod Enums)

All enum values are shared via `packages/shared` so the mobile UI, Express API, Mongoose schemas, and Gemini JSON schemas never drift.

### 4.1 Shared Enums
- `GarmentCategory`: `"top" | "bottom" | "footwear" | "outerwear" | "one_piece" | "accessory"`
  - *Note:* `one_piece` handles kurtas/dresses/jumpsuits/co-ord sets so the stylist doesn't force a separate bottom when inappropriate.
- `GarmentStatus`: `"active" | "laundry" | "archived"`
- `Pattern`: `"solid" | "striped" | "checked" | "floral" | "graphic" | "textured" | "other"`
- `Fit`: `"slim" | "regular" | "relaxed" | "oversized" | "tailored"`
- `Season`: `"summer" | "monsoon" | "winter" | "all_season"`
- `StyleVibe`: `"casual" | "smart_casual" | "streetwear" | "formal" | "ethnic" | "athleisure" | "minimalist"`

### 4.2 `ClothingItem` Collection

```ts
{
  _id: ObjectId,
  ownerId: string,                 // Personal user ID (supports future multi-user cleanly)
  name: string,                    // Short label, e.g. "Olive Linen Overshirt"
  brand?: string,
  status: "active" | "laundry" | "archived",

  source: {
    type: "camera" | "gallery" | "share_sheet" | "url",
    url?: string                   // Optional online product reference link
  },

  media: {
    originalKey: string,
    originalUrl: string,
    cutoutUrl?: string,            // Transparent background PNG/WebP (async)
    thumbnailUrl?: string,         // 320px WebP for fast grid scrolling
    dominantHex?: string           // e.g. "#556B2F"
  },

  category: GarmentCategory,
  subCategory: string,             // e.g. "overshirt", "chino", "white_sneaker"

  tags: {
    primaryColor: string,          // Normalized color name, e.g. "olive"
    secondaryColor?: string,
    pattern: Pattern,
    fit: Fit,
    fabricGuess: string,           // e.g. "linen", "cotton", "denim"
    formalityLevel: number,        // Integer 1 (gym/lounge) .. 5 (black tie/formal)
    seasons: Season[],
    styleVibes: StyleVibe[],
    aiSummary: string              // Concise 1-sentence stylist context
  },

  userVerified: boolean,           // True once user confirms/edits AI tags
  ingestion: {
    state: "pending" | "processing" | "ready" | "failed",
    cutoutState: "pending" | "ready" | "skipped" | "failed",
    error?: string,
    modelUsed?: string
  },

  usage: {
    pairedCountSaved: number,      // Incremented only when user saves/favorites an outfit
    wornCount: number,             // Incremented when user logs "Wore this"
    lastWornAt?: Date,
    lastGeneratedAt?: Date
  },

  createdAt: Date,
  updatedAt: Date
}
```

**Required Indexes on `ClothingItem`:**
- `{ ownerId: 1, status: 1, category: 1 }`
- `{ ownerId: 1, "usage.pairedCountSaved": 1, "usage.lastWornAt": 1 }` (powers Unpaired/Neglected rescue)
- `{ ownerId: 1, "tags.seasons": 1, "tags.formalityLevel": 1 }` (powers fast Stylist pre-filtering)

### 4.3 `Outfit` Collection

```ts
{
  _id: ObjectId,
  ownerId: string,
  name: string,                    // e.g. "Rainy Day Smart Casual"
  occasion: string,                // e.g. "Casual office", "Coffee date"
  weatherContext?: string,         // e.g. "monsoon", "humid_summer"
  source: "ai_generated" | "ai_unpaired_rescue" | "manual",

  items: [
    {
      itemId: ObjectId,            // ref: ClothingItem
      slot: GarmentCategory        // Explicit slot makes Collage UI deterministic
    }
  ],

  itemSignature: string,           // Sorted itemIds joined hash (prevents duplicate outfits)
  stylistNote: string,             // Why textures, silhouette, and colors work
  colorHarmonyNote?: string,

  isFavorite: boolean,
  rating: -1 | 0 | 1,              // -1 = disliked, 0 = neutral, 1 = liked
  wornCount: number,
  lastWornAt?: Date,

  createdAt: Date,
  updatedAt: Date
}
```

**Required Indexes on `Outfit`:**
- `{ ownerId: 1, isFavorite: 1, createdAt: -1 }`
- `{ ownerId: 1, itemSignature: 1 }` (fast duplicate suppression)

### 4.4 `WearLog` & `WardrobeGapReport` Collections
- **`WearLog`:** `{ ownerId, outfitId?, itemIds: ObjectId[], occasion?, wornAt: Date }` — immutable history for "last worn" stats and preventing repeating the same outfit 2 days in a row.
- **`WardrobeGapReport`:** `{ ownerId, wardrobeItemCount, wardrobeVersionHash, suggestions: [...], createdAt }` — caches gap analysis so opening Insights doesn't trigger expensive LLM calls unless the wardrobe changed or the user clicks "Refresh".

---

## 5. Core Workflows & Guardrails

### 5.1 Smart Wardrobe Ingestion (Non-Blocking)
1. **Mobile Client:** User picks/captures photo (or shares via `expo-share-intent`), crops/compresses to `<= 1024px` JPEG/WebP (`compress: 0.75`).
2. **Compressed Upload:** Mobile uploads the compressed image (`multipart/form-data`) to `POST /api/v1/media/upload` (API optionally compresses/generates a `320px` thumbnail via `sharp` and persists a `MediaAsset` document in MongoDB).
3. **Item Creation:** Mobile calls `POST /api/v1/items` with `{ mediaId, source }` (or uploads + creates in one step). API creates `ClothingItem` immediately with `ingestion.state = "processing"` and returns `202 Accepted`.
4. **Async Enrichment:**
   - **Step 1 (Vision Tagging):** Reads the compressed `Buffer` directly from MongoDB and sends it as inline base64 to Gemini Vision with strict `responseSchema` matching `ClothingItemTagsSchema`. Saves structured tags + sets `ingestion.state = "ready"`.
   - **Step 2 (Cutout):** Optionally runs background removal asynchronously and stores the cutout `Buffer` in `MediaAsset`. If cutout is skipped or fails, UI gracefully displays `originalUrl` (`/api/v1/media/:id`).
5. **User Verification:** User sees the item immediately in the grid and can tweak any AI-guessed tag (`userVerified = true`).

### 5.2 Online Purchase Link Ingestion (Pragmatic 3-Tier Strategy)
Because Indian and global fashion sites (Myntra, Ajio, Flipkart, Zara) aggressively block headless scrapers:
1. **Tier 1 — Share Sheet (Primary):** User taps *Share -> DripOS* inside the shopping app (`expo-share-intent`). Captures product URL + shared image/title directly on-device without fighting anti-bot walls.
2. **Tier 2 — Lightweight Server Metadata:** For pasted URLs, API performs a 3-second fetch parsing `application/ld+json` (`schema.org/Product`) and OpenGraph (`og:image`, `og:title`) tags.
3. **Tier 3 — Graceful Fallback:** If blocked (HTTP 403/captcha), API saves `source.url` as a reference bookmark and prompts the user to attach a product screenshot—which Vision AI auto-tags identically.

### 5.3 The "Fashion Designer" Engine (Generation + Validation)
1. **Pre-Filter in MongoDB (Context Budget Control):**
   - Exclude `status !== "active"` (skips clothes in `laundry` or `archived`).
   - Filter by requested `season`/`weather`, optional `formalityLevel` window (e.g. `±1`), and prioritize items not worn in the last 7 days.
   - If wardrobe exceeds ~150 matching items, sample a balanced pool across categories (`top`, `bottom`, `footwear`, `outerwear`, `one_piece`) while pinning any requested `anchorItemIds` or `unpairedOnly` items.
2. **Compact Context Injection:**
   - Serialize each candidate into a minimal JSON line/object: `{ id, cat, sub, c1, c2, pat, fit, fab, form, seas, vibe, saved, worn }`.
   - Inject up to 3–5 recent **liked (`rating: 1`)** and **disliked (`rating: -1`)** outfit signatures/notes as **Taste Memory** so the stylist learns personal preferences.
3. **Deterministic Outfit Validator (Critical Guardrail):**
   Before returning AI-generated outfits to the mobile app, the backend verifies every outfit:
   - Every `itemId` exists in the pre-filtered MongoDB candidate map for this `ownerId`.
   - Composition rule passes: either `(top + bottom + footwear)` OR `(one_piece + footwear)`, plus optional `outerwear`/`accessory`, with no duplicate `itemId` inside the same outfit.
   - `itemSignature` does not match an already saved or `rating === -1` disliked outfit.
   - Invalid outfits are dropped (or repaired/retried once automatically if < 3 valid outfits remain).

### 5.4 Unpaired Rescue & Gap Analysis
- **Unpaired Rescue Mode:** Queries `ClothingItem` where `status === "active"` and `usage.pairedCountSaved === 0` (or `wornCount === 0`), picks up to 5 neglected anchor items, and instructs the stylist to build 1–2 outfits around each anchor using existing wardrobe pieces.
- **Gap Analysis:** Computes category/color/formality distribution in MongoDB + passes the compact wardrobe summary to the reasoning model to recommend **3 high-leverage purchases**—explicitly listing which existing `itemIds` each suggested purchase would pair with and how many new combinations it unlocks.

---

## 6. REST API Contract (`/api/v1`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `POST` | `/auth/session` | Personal PIN/passkey or JWT login (single-user friendly) |
| `POST` | `/media/upload` | Upload compressed garment image & store `MediaAsset` in MongoDB |
| `GET` | `/media/:id` | Stream compressed image (`?variant=original|thumb|cutout`) with cache headers |
| `POST` | `/items` | Register uploaded garment & enqueue Vision tagging + cutout |
| `POST` | `/items/ingest-url` | Best-effort OG / JSON-LD metadata extraction for product URL |
| `GET` | `/items` | Paginated wardrobe query (`category`, `season`, `status`, `unpairedOnly`, `q`) |
| `GET` | `/items/:id` | Single garment details + outfits containing this item |
| `PATCH` | `/items/:id` | Update tags, verify AI tags, or toggle `status` (`active` / `laundry`) |
| `DELETE` | `/items/:id` | Archive or permanently delete item + clean up object storage |
| `POST` | `/outfits/generate` | Generate N validated outfits (`occasion`, `weather`, `anchorItemIds`, `mode`) |
| `POST` | `/outfits` | Save/favorite an outfit (increments `pairedCountSaved` on items) |
| `GET` | `/outfits` | List saved/favorite outfits with populated garment thumbnails |
| `POST` | `/outfits/:id/wear` | Log outfit as worn today (updates `WearLog`, `wornCount`, `lastWornAt`) |
| `POST` | `/outfits/:id/feedback` | Rate outfit (`1` or `-1`) to refine future AI styling |
| `GET` | `/insights/gap-analysis` | Return cached or freshly computed 3-item wardrobe gap report |
| `GET` | `/insights/stats` | Closet utilization %, most-worn items, neglected items count |

---

## 7. Security, Cost Control & Testing Strategy

### 7.1 Security & Privacy
- Store auth tokens in `expo-secure-store`; never ship API keys (`GEMINI_API_KEY`, `R2_SECRET_KEY`) in the mobile bundle.
- Enforce presigned upload constraints: `content-type` allowlist (`image/jpeg`, `image/png`, `image/webp`) and max `10 MB` file size.
- Validate all routes with `ownerId` ownership checks even in personal mode.
- Rate-limit `/outfits/generate` and `/items` AI endpoints to protect against accidental client loops or runaway API bills.

### 7.2 Cost Optimization Benchmarks
- **Image Sizing:** Compressing uploads to `<= 1024px` keeps Vision tagging under ~300–600 tokens per garment.
- **Cutouts on Demand / Deferred:** Run background removal only for `active` items and keep `originalUrl` as immediate fallback.
- **Caching:** Cache `WardrobeGapReport` by `wardrobeVersionHash` (hash of active item IDs + updated timestamps) so repeated views cost \$0.

### 7.3 Testing & AI Evaluation Suite
1. **Unit Tests (Vitest/Jest):**
   - Zod schema validation & malformed AI payload rejection.
   - Outfit composition validator (rejects missing footwear, duplicate items, two bottoms, or disliked signatures).
   - MongoDB pre-filter builder.
2. **Integration Tests:**
   - Express API + `mongodb-memory-server` with a deterministic `MockAIProvider` and mocked presigner.
3. **Prompt / Model Eval Harness (`tests/evals/`):**
   - Curated fixture set of ~15–20 garment images and a sample 30-item wardrobe JSON.
   - Run whenever changing prompts or switching models (`gemini-2.5-flash` -> newer model) to verify tag accuracy and 100% schema/validator pass rates.

---

## 8. Engineering Rules & Phased Implementation Roadmap

### Mandatory Development Rules
1. **Modular React Native Components:** Keep every screen, component, and hook small, single-purpose, and composable—never put thousands of lines into a single file.
2. **Expo Go Version Target:** All mobile dependencies and Expo SDK configuration must match **Expo Go `58.0.5`**.
3. **Smoke-Test First:** Before writing feature code, create and run a minimal React Native / Expo app to confirm it boots cleanly in Expo Go `58.0.5`.
4. **Strict Phased Delivery:** Complete and verify each phase end-to-end before starting the next.

### Phase 0 — Smoke Test, Foundation & Contracts
- **Gate 1 (Baseline Smoke Test):** Initialize a minimal Expo app compatible with **Expo Go `58.0.5`** and verify a simple React Native screen renders and reloads cleanly on device/emulator before adding project complexity.
- Initialize TypeScript monorepo (`apps/api`, `apps/mobile`, `packages/shared`).
- Define shared Zod schemas (`ClothingItem`, `Outfit`, enums).
- Set up Express skeleton, Zod env config, `pino` logger, MongoDB Atlas connection, R2/Cloudinary presigner, and personal auth middleware.

### Phase 1 — Smart Wardrobe Ingestion (MVP)
- Build `POST /media/presign`, `POST /items`, `GET /items`, `PATCH /items/:id`.
- Implement `GeminiProvider.analyzeGarmentImage` with strict `responseSchema`.
- Build Expo Wardrobe Grid, Camera/Gallery picker with client-side compression, processing state indicator, and Tag Editor modal.

### Phase 2 — The Stylist Engine & Collage UI
- Build MongoDB pre-filter, `GeminiProvider.generateOutfits`, **Outfit Validator**, and signature deduplication.
- Build `POST /outfits`, `POST /outfits/:id/wear`, and `POST /outfits/:id/feedback`.
- Build the Expo **Outfit Collage View** (layered `outerwear` / `top` / `bottom` / `footwear` / `accessory`), occasion/weather filter chips, favorite saving, and "Wore Today" button.

### Phase 3 — Cutouts, Share Sheet & Smart Insights
- Add async background removal (`cutoutUrl`) and thumbnail pipeline.
- Integrate `expo-share-intent` + `POST /items/ingest-url` (OG/JSON-LD parser + screenshot fallback).
- Implement **Unpaired Rescue Mode**, **Taste Feedback memory** injection, **Laundry toggle**, and cached **Wardrobe Gap Analysis** screen.

