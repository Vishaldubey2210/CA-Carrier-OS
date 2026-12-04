# EZapply SEO Audit & Redesign Report (2026-12-04)

## 1. Lighthouse Mobile Snapshot (`http://localhost:3001/` — Next.js Dev Server)
- **Performance:** 86–90 (FCP: `0.2s–0.4s`, LCP: `0.9s–1.5s`, CLS: `0`, Speed Index: `0.6s–0.8s`, TBT: `400ms–550ms` in unminified dev mode)
- **Accessibility:** 98
- **Best Practices:** 96
- **SEO:** 91

## 2. Technical SEO Fixes Implemented
- **Robots (`apps/web/src/app/robots.ts`):** Added explicit allow rules for public routes and AI search crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`), disallowed private workspace routes (`/api/`, `/dashboard`, `/career`, `/resumes`, `/interviews`, `/practice`, `/growth`, `/billing`, `/settings`, `/onboarding`, `/admin`), and linked `sitemap.xml`. (`HTTP 200` verified)
- **Dynamic XML Sitemap (`apps/web/src/app/sitemap.ts`):** Expanded to include `/jobs`, `/careers`, `/articleship`, all 8 programmatic career-track landing pages (`/careers/<slug>`), and all informational pages. (`HTTP 200` verified)
- **Web App Manifest (`apps/web/src/app/manifest.ts`):** Added PWA manifest metadata.
- **GEO / AI Search Readiness (`apps/web/public/llms.txt`):** Added structured `llms.txt` listing public pages, all 8 universal career tracks, and sitemap URL. (`HTTP 200` verified)

## 3. On-Page SEO & SSR Metadata
- **Shared Metadata Builder (`apps/web/src/lib/seo.ts`):** Added `buildPageMetadata()` enforcing unique `<title>`, `<meta name="description">`, `alternates.canonical`, `openGraph`, `twitter`, and `robots` directives.
- **Route-Level SSR Metadata:** Converted `apps/web/src/app/page.tsx` to a Server Component and added SSR `layout.tsx` metadata exports for `/jobs`, `/careers`, `/features`, `/pricing`, `/faq`, `/about`, `/how-it-works`, `/contact`, and `/articleship`.
- **Programmatic Career Track Pages (`apps/web/src/app/careers/[slug]/page.tsx`):** Statically generated SSR pages for all 8 global career disciplines (`engineering-tech`, `law-policy`, `business-management`, `finance-ca`, `healthcare-life-sciences`, `design-media`, `science-academia`, `public-sector-global`) with semantic `<main>`, `<nav aria-label="Breadcrumb">`, `<h1>`, and internal cross-links.

## 4. Schema.org JSON-LD
- **Home (`/`):** `Organization` + `WebSite` with `SearchAction` (`/jobs?q={search_term_string}`).
- **Career Tracks (`/careers/[slug]`):** `BreadcrumbList` + `CollectionPage` with `Occupation` entities.
- **FAQ (`FAQSection.tsx`):** `FAQPage` structured data.

