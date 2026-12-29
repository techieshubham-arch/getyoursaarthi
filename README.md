# GetYourSaarthi

College hostel roommate matching web app built to form compatible **3-person rooms** within each student's own gender and hostel group.

## Tech Stack
- **Frontend & Backend:** Next.js (App Router, TypeScript), Tailwind CSS
- **Database:** PostgreSQL on Neon + Prisma ORM
- **Auth:** Better Auth with Google OAuth
- **Photos (optional):** Cloudinary signed uploads
- **Hosting:** Vercel *(free plan is non-commercial use only)*
- **Validation & Tests:** Zod, Vitest

## Quick Start

1. **Copy environment template**
   ```bash
   cp .env.example .env
   ```
   Fill in:
   - `DATABASE_URL` and `DIRECT_URL` (from Neon)
   - `BETTER_AUTH_SECRET` (random 32+ char string)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (redirect URI: `<APP_URL>/api/auth/callback/google`)
   - `ADMIN_SEED_EMAIL` (auto-promoted to `ADMIN` on first Google sign-in)
   - Optional: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

2. **Push schema & generate Prisma client**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

3. **Run tests & dev server**
   ```bash
   npm test
   npm run dev
   ```

4. **Optional: Seed 1,000 synthetic students (performance check)**
   ```bash
   npx tsx prisma/seed.ts --demo
   ```

## Privacy & Safety Guarantees
- Smoking, drinking, and religious practice answers are **never** returned in other students' profile APIs, feed cards, or shared tags.
- Phone numbers are revealed **only** after all required acceptances inside a confirmed group (`2/3` or `3/3`).
- Blocked students never see each other or share a group (union of all members for groups).
- Account deletion clears all personal data and profile answers while keeping anonymous `blocks_reports` rows.

## Pilot Testing (20–30 Hostellers)
- Adjust question weights or options in the single source of truth: `src/lib/questionnaire.ts`.
- Adjust hostel names per gender in: `src/lib/constants.ts`.
- Re-run `npm test` after any weight change to confirm total weight stays `100`.
