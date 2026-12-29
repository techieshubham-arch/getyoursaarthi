# GetYourSaarthi PDR (v1 — Updated)

**Goal:** Help college hostellers form compatible 3-person rooms, matched only within their own gender and hostel group.

## User Flow
1. Sign in with any Google account.
2. Submit name, phone, gender, hostel, and roll number.
3. Admin checks these against college records or ID, then approves.
4. Fill Set A (about me) and Set B (what I want).
5. View ranked matches and send a request.
6. When it is accepted, the two form a group (`2/3`).
7. The group finds a third member.

## Three-Person Room Rules
- A student can belong to only one group at a time.
- The third student must pass dealbreakers both ways with both members.
- The third student and both members must accept.
- Group match % is the lowest of the pair scores (`min(pair(C, A), pair(C, B))`), so one poor fit isn't hidden by an average.
- A full group (`3/3`) leaves the feed, and its pending requests are cancelled.
- If someone leaves (`3 → 2`), the group reappears with a free place. If `2 → 1`, the group auto-dissolves back to solo.
- Two groups cannot merge in version 1.

## Questions and Weights (Total: 100)
| # | Question | Options | Weight | Set B | Ordered (Half Points) |
| :--- | :--- | :--- | :---: | :---: | :---: |
| 1 | Sleep, normal days | Before 11 pm, up before 7 / 11 pm to 1 am, up 7 to 9 / After 1 am, up after 9 | 12 | Yes (no "Any") | Yes |
| 2 | Cleaning the room and bathroom | Daily / 2–3 times a week / Weekly or less | 12 | Yes (no "Any") | Yes |
| 3 | Light and noise at night | Dark and quiet / Lamp and headphones are fine / Lights and speaker are fine | 11 | Yes | Yes |
| 4 | Smoking *(hidden)* | Never / Sometimes / Regularly | 11 | Yes | Yes |
| 5 | Drinking *(hidden)* | Never / Sometimes / Regularly | 9 | Yes | Yes |
| 6 | Visitors in the room | Rarely / 1–2 times a week / Almost daily | 9 | Yes | Yes |
| 7 | Food | Veg / Egg but no meat / Non-veg | 7 | Yes | No |
| 8 | Sleep, exam days | Sleep early, study in the morning / Study till about 2 am / Study most of the night | 6 | No | Yes |
| 9 | Study habit | 2 hours daily / A few times a week / Only on exam days | 6 | No | Yes |
| 10 | Year | 1st / 2nd / 3rd / 4th | 4 | Yes | No |
| 11 | Religious practice *(hidden)* | Daily puja or prayer / Believer / Atheist | 4 | No | Yes |
| 12 | Course | BTech / BCA / BSc Nursing / BCom | 3 | Yes | No |
| 13 | Goal after college | Job / Higher studies / Government exam / Business / Not sure | 2 | No | No |
| 14 | Interests (up to 3) | Cricket, football, badminton, gym, music, gaming, reading, movies, art, coding | 2 | No | No |
| 15 | Outings | Rarely / Weekends / Very often | 2 | No | Yes |

## Matching Logic
- Calculate scores both ways: `√(A→B × B→A)`.
- Set B questions: full weight if the other student's answer is one of your choices; `"Any"` or selecting all options skips the question.
- Half points for neighbouring answers where options have an order (Q1–6, Q8, Q9, Q11, Q15). On ordered Set B multi-select questions, award half points if the other student's Set A answer neighbours any of your selected options.
- Interests: `shared picks / all different picks`. Skip if *either* student picks none.
- Sleep (Q1) and cleanliness (Q2) preferences cannot be `"Any"`.
- Dealbreakers must pass both ways between every pair (and with both members of a `2/3` group).
- With fewer than 5 strict matches, show **close matches** that miss exactly **1 of your own dealbreakers**.

## Data and Tech
- **Stack:** Next.js (App Router, TypeScript), Tailwind CSS, PostgreSQL on Neon, Prisma, Better Auth (Google OAuth), Cloudinary (optional photos), Vercel (free plan non-commercial only).
- **Tables:** `users`, `session`, `account`, `verification`, `profiles`, `groups`, `group_members`, `requests`, `request_approvals`, `blocks_reports`.

## Privacy and Safety
- Share phone numbers **only** after all required acceptances (confirmed group members).
- Never show religion, smoking, or drinking answers to other students (neither in profiles, match tags, nor API responses).
- Blocked students never see each other or share a group. Blocking a teammate removes the blocker (dissolving if down to 1).
- Account deletion removes all personal data and profiles while keeping anonymous moderation records (`blocks_reports`).
- Server checks gender group, hostel, and approval status on every request.
- Performance target: match list loads within 2 seconds with 1,000 students.

## Not in Version 1
Chat, automatic room allotment, payments, multiple colleges, mobile app, stored match tables, background jobs, or caching.

## Build Order & Timeline
1. Login and admin approval
2. Questionnaire
3. Matching
4. Requests and 3-person groups
5. Block and report
6. Test with 20–30 hostellers

*Room allotment date is not decided yet, so there is no fixed launch date.*
