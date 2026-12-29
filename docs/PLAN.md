# GetYourSaarthi — Execution Phases

- **Phase 0:** Foundation, docs, logo asset, Next.js + Tailwind + ESLint + Zod + Vitest setup, modular CSS design tokens.
- **Phase 1:** Prisma schema (Neon PostgreSQL), Better Auth (Google), auth guards, onboarding form, Admin approval dashboard, admin seed helper.
- **Phase 2:** Questionnaire config (`src/lib/questionnaire.ts`), Zod validation, Set A/B + dealbreakers UI, edit profile, optional Cloudinary photo upload.
- **Phase 3:** Matching engine (`src/lib/matching.ts`), unit tests + 1,000-student benchmark, ranked feed (20/page, safe tags, close matches), safe profile detail view.
- **Phase 4:** Transactional requests & 3-person groups (`src/lib/groups.ts`, `src/lib/requests.ts`), multi-party approvals, phone reveal gating, Requests & My Room Group pages.
- **Phase 5:** Block & report modal/actions, bidirectional group-aware blocking, Admin Reports Queue, account deletion with PII anonymization.
- **Phase 6:** 1,000-student synthetic seed script, security/privacy leak audit, `tsc --noEmit`, `eslint`, `vitest`, `next build`, pilot checklist for 20–30 hostellers.
