# Assessment Submission Checklist

Status reflects repository evidence available at Phase 7 documentation time. “Verified” means supported by committed repository content or an executed check; it does not imply a manual browser or hosting check.

## Repository and documentation

- [x] **Verified in repository:** Root README includes project overview, architecture diagram, setup, APIs, security decisions, performance data, limitations, and future improvements.
- [x] **Verified in repository:** `server/.env.example` contains placeholders rather than production credentials; actual `server/.env` must remain private.
- [x] **Verified in repository:** `docs/CODEZERO_USAGE.md` records commit-backed milestones and labels missing primary evidence.
- [x] **Disclosed limitation:** Original CodeZero activity screenshots are unavailable; no replacement evidence was fabricated. The application screenshots are not CodeZero activity records.
- [x] **Verified:** All eight manually captured screenshots are present in `docs/screenshots/`, valid PNGs, and visually reviewed; the README embeds each one.
- [ ] **Manual check required:** Confirm the GitHub repository is public and the assessment reviewer can access it.
- [ ] **Manual check required:** Review README rendering on GitHub, including Mermaid diagram and relative documentation links.
- [ ] **Pending primary evidence:** Provide original CodeZero activity screenshots or other genuine task/review records if they become available and are required by the assessment rubric.

## Screenshots and manual application walkthrough

- [x] **Completed:** Capture and visually review `docs/screenshots/login.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/registration.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/issue-management.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/issue-creation.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/issue-details.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/analytics-dashboard.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/mobile-responsive.png`.
- [x] **Completed:** Capture and visually review `docs/screenshots/invalid-login.png`.
- [ ] **Pending manual action:** Run the app locally and manually verify registration/login/logout, session restoration/expiry, issue CRUD/search/filter/sort/pagination, dashboard metrics, retry/error/empty states, and mobile/keyboard accessibility.
- [ ] **Pending manual action:** Inspect every screenshot for private data, secrets, cookies, or visible developer tools before adding it.

## Automated verification

Phase 7 verification has now run: **46/46** tests passed (23 backend + 23 frontend), ESLint and production build passed, both dependency audits reported zero vulnerabilities, and `git diff --check` was clean. The production build measured the initial JS at 360.12 kB minified / 112.12 kB gzip and the dashboard chunk at 444.41 kB / 125.24 kB gzip.

- [x] **Verified:** `npm --prefix server test` — 23 passed, 0 failed.
- [x] **Verified:** `npm --prefix client run test -- --run` — 23 passed.
- [x] **Verified:** `npm --prefix client run lint` — passed.
- [x] **Verified:** `npm --prefix client run build` — passed without warnings; bundle sizes above.
- [x] **Verified:** `npm --prefix client audit` — 0 vulnerabilities.
- [x] **Verified:** `npm --prefix server audit` — 0 vulnerabilities.
- [x] **Verified:** `git diff --check` — clean.

Backend tests must continue using their isolated in-memory MongoDB and must never target or alter Atlas demonstration data.

## Secret protection and final submission

- [x] **Verified in repository:** Ignore rules exclude `.env`; example config remains placeholder-only.
- [ ] **Manual check required:** Review staged/submission files and GitHub history for accidentally committed secrets. Never paste secrets into the assessment or screenshots.
- [ ] **Manual check required:** Ensure any actual deployment URL is tested and intentionally public; no deployment URL is asserted by these docs.
- [ ] **Pending manual action:** Add genuine primary CodeZero evidence records if they become available and the assessment requests them.
- [ ] **Pending manual action:** Confirm final submission format, repository URL, and any assessment portal requirements.
- [ ] **Pending manual action:** Submit the verified repository and required evidence to Frigga Cloud.

No commit, merge, or push is performed automatically as part of this work.
