# EZapply SEO Action Plan (2026-12-04)

## Completed in Codebase
1. **[High Impact] Per-Route SSR Metadata & Canonicals:** Implemented via `apps/web/src/lib/seo.ts` and route `layout.tsx` files.
2. **[High Impact] Expanded `sitemap.ts` & `robots.ts`:** Added `/jobs`, `/careers`, `/careers/[slug]`, and AI crawler directives.
3. **[High Impact] Programmatic Career Track Landing Pages:** Created `/careers/[slug]` with `generateStaticParams`, `BreadcrumbList`, and `CollectionPage` JSON-LD.
4. **[Quick Win] GEO (`llms.txt`) & `WebSite` `SearchAction` Schema:** Added `apps/web/public/llms.txt` and `SearchAction` JSON-LD on `/`.

## Next Production Recommendations
1. **Run Production Build Audit:** Run `pnpm build && pnpm --filter @ca-career-os/web start` and re-run Lighthouse on production mode (dev mode inflates TBT due to unminified React/HMR bundles).
2. **Add `opengraph-image.tsx` & `favicon.ico`:** Generate a branded 1200×630 OpenGraph image in `apps/web/src/app/opengraph-image.tsx` for rich social previews.
3. **Individual Job Detail Pages (`/jobs/[id]`):** Add SSR job detail pages with `JobPosting` JSON-LD (`title`, `hiringOrganization`, `jobLocation`, `baseSalary`, `validThrough`) for Google Jobs indexing.

