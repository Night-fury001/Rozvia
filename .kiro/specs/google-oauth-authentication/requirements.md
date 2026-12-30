# Requirements Document

## Introduction

This document specifies the requirements for adding Google OAuth 2.0 authentication to TalentMatch AI. The existing system supports email/password login with JWT-based sessions (15-minute access tokens + 7-day refresh tokens stored as httpOnly signed cookies). Google OAuth must integrate seamlessly into that session model — new Google users auto-register, returning Google users log in, and existing email/password users who share the same Gmail address get their accounts linked. Because Google already verifies email ownership, Google-authenticated users bypass the existing email-verification step and receive `isVerified = true` immediately. After a first-time Google sign-in, users are directed to a role-selection screen to choose CLIENT (job seeker) or RECRUITER before proceeding to their dashboard.

---

## Glossary

- **AuthServer**: The Node.js/Express backend responsible for authentication, session management, and JWT issuance.
- **OAuthFlow**: The Google OAuth 2.0 Authorization Code flow handled exclusively server-side.
- **GoogleIdToken**: The JWT issued by Google and verified by the AuthServer using `google-auth-library` to confirm the user's identity and email.
- **StateParam**: A cryptographically random, single-use value included in the OAuth redirect and verified on callback to prevent CSRF attacks.
- **Session**: A pair of JWT access token (15-minute lifetime) and refresh token (7-day lifetime, stored as an httpOnly signed cookie), identical in structure to sessions issued by email/password login.
- **CompleteProfilePage**: The frontend page at `/auth/complete-profile` where first-time Google users pick their role (CLIENT or RECRUITER) and provide their display name.
- **PendingOAuthCookie**: A short-lived, httpOnly, signed cookie set by the AuthServer immediately after a successful Google callback when the user has no role yet, carrying the Google subject ID and email so the CompleteProfilePage can finalise registration.
- **ProfileRecord**: Either a `JobSeekerProfile` or `RecruiterProfile` Prisma record created when a user's role is established.
- **AccountLink**: The act of associating a `googleId` with an existing email/password user record so the user can sign in via either method.
- **GoogleId**: The stable `sub` (subject) field from a GoogleIdToken, stored as `googleId` on the User model.
- **Client**: The React + Vite single-page application served to the browser.
- **Validator**: The server-side input validation layer in `server/validators/`.

---

## Requirements

### Requirement 1: Initiate Google OAuth Flow

**User Story:** As a visitor, I want to click "Continue with Google" on the login or register page so that I am redirected to Google's consent screen to authenticate with my Google account.

#### Acceptance Criteria

1. WHEN a browser sends `GET /api/auth/google`, THE AuthServer SHALL generate a cryptographically random `StateParam` of at least 32 bytes using a CSPRNG (e.g., `crypto.randomBytes(32).toString('hex')`).
2. WHEN a browser sends `GET /api/auth/google`, THE AuthServer SHALL store the `StateParam` value in a cookie named `oauth_state` with the attributes `HttpOnly`, `Secure`, `SameSite=Lax`, and `Max-Age=600` (10 minutes).
3. WHEN a browser sends `GET /api/auth/google`, THE AuthServer SHALL redirect the browser to `https://accounts.google.com/o/oauth2/v2/auth` with query parameters `client_id` (from `GOOGLE_CLIENT_ID`), `redirect_uri` (from `GOOGLE_REDIRECT_URI`), `response_type=code`, `scope=openid email profile`, and `state` equal to the stored `StateParam` value.
4. THE AuthServer SHALL store `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` exclusively in server-side environment variables; these values SHALL NOT appear in any HTTP response body, response header, or client-side bundle.
5. IF `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is absent or empty at server startup, THE AuthServer SHALL emit a `console.error` message containing the text `[oauth] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not configured` and SHALL NOT register the `/api/auth/google` or `/api/auth/google/callback` routes.

---

### Requirement 2: Handle Google OAuth Callback and CSRF Validation

**User Story:** As the AuthServer, I want to validate Google's callback request before processing it so that replay and CSRF attacks are rejected.

#### Acceptance Criteria

1. WHEN Google redirects to `GET /api/auth/google/callback`, THE AuthServer SHALL perform checks in this order: (a) check for Google `error` query param, (b) validate `state` against `oauth_state` cookie, (c) validate `code` presence.
2. IF the `error` query parameter is present (e.g., `access_denied`), THEN THE AuthServer SHALL delete the `oauth_state` cookie and redirect the browser to `${CLIENT_URL}/login?error=oauth_denied`.
3. IF the `oauth_state` cookie is absent, OR the `state` query parameter is absent or empty, OR the `state` value does not byte-for-byte match the `oauth_state` cookie value, THEN THE AuthServer SHALL delete the `oauth_state` cookie, log a warning with the message `[oauth] State parameter mismatch` (no token values), and redirect to `${CLIENT_URL}/login?error=oauth_state_mismatch`.
4. WHEN the `state` validation succeeds, THE AuthServer SHALL immediately clear the `oauth_state` cookie (set `Max-Age=0`) to prevent reuse.
5. IF the `code` query parameter is absent or empty after state validation, THEN THE AuthServer SHALL clear the `oauth_state` cookie and redirect to `${CLIENT_URL}/login?error=oauth_missing_code`.

---

### Requirement 3: Exchange Authorization Code for Google Identity

**User Story:** As the AuthServer, I want to exchange Google's authorization code for a verified identity so that I can determine which TalentMatch AI user account to associate with the session.

#### Acceptance Criteria

1. WHEN the `state` validation succeeds and `code` is present, THE AuthServer SHALL call `oauth2Client.getToken(code)` using the `google-auth-library` `OAuth2Client` configured with `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI`.
2. WHEN `getToken` returns tokens, THE AuthServer SHALL call `oauth2Client.verifyIdToken({ idToken: tokens.id_token, audience: GOOGLE_CLIENT_ID })` to verify the ID token signature, expiry, and audience.
3. WHEN `verifyIdToken` returns a payload, THE AuthServer SHALL extract `payload.sub` as `googleId`, `payload.email` as `email`, and `payload.name` as `name`.
4. IF `getToken` or `verifyIdToken` throws any exception, THE AuthServer SHALL catch it, log `[oauth] Token exchange/verification failed: ${err.message}` (without including raw token strings), and redirect to `${CLIENT_URL}/login?error=oauth_token_invalid`.
5. IF `payload.email` is falsy or does not include the character `@`, THE AuthServer SHALL redirect to `${CLIENT_URL}/login?error=oauth_no_email`.

---

### Requirement 4: Create or Retrieve the User Account

**User Story:** As a new or returning user, I want the system to automatically create my account or find my existing one after I authenticate with Google so that I can access TalentMatch AI without a separate registration step.

#### Acceptance Criteria

1. WHEN a verified `googleId` and `email` are available, THE AuthServer SHALL first query `prisma.user.findUnique({ where: { googleId } })` to check for an existing OAuth-linked account.
2. IF a user record is found by `googleId`, THE AuthServer SHALL update `lastLoginAt` to the current timestamp and proceed to the has-profile check (Requirement 5 / Requirement 6).
3. IF no record is found by `googleId`, THE AuthServer SHALL query `prisma.user.findUnique({ where: { email } })` to check for an existing email/password account.
4. IF a record is found by `email` and its `googleId` field is already set to a different non-null value, THE AuthServer SHALL redirect to `${CLIENT_URL}/login?error=oauth_account_conflict` without modifying any record.
5. IF a record is found by `email` and its `googleId` is null, THE AuthServer SHALL perform an AccountLink within a Prisma transaction: `prisma.user.update({ where: { email }, data: { googleId, isVerified: true, lastLoginAt: new Date() } })`.
6. IF no record is found by `googleId` or `email`, THE AuthServer SHALL create a new `User` within a Prisma transaction with `{ email, googleId, isVerified: true, passwordHash: null, isActive: true, role: 'CLIENT', lastLoginAt: new Date() }`.
7. IF any Prisma query or write in this requirement throws, THE AuthServer SHALL catch the error, log `[oauth] DB error during user lookup/create: ${err.message}`, and redirect to `${CLIENT_URL}/login?error=oauth_token_invalid`.

---

### Requirement 5: Role Selection for First-Time Google Users

**User Story:** As a first-time Google user, I want to be asked to choose my role (job seeker or recruiter) and provide my display name so that TalentMatch AI can create the right profile for me.

#### Acceptance Criteria

1. WHEN the user record from Requirement 4 has no associated `JobSeekerProfile` and no associated `RecruiterProfile`, THE AuthServer SHALL classify the user as first-time and proceed with criteria 2–3 rather than session issuance.
2. WHEN the user is classified as first-time, THE AuthServer SHALL set a cookie named `pending_oauth` containing a JSON string `JSON.stringify({ userId, email, name })` signed with `COOKIE_SECRET`, with attributes `HttpOnly`, `Secure`, `SameSite=Strict`, `Max-Age=900` (15 minutes).
3. WHEN the `pending_oauth` cookie is set, THE AuthServer SHALL redirect the browser to `${CLIENT_URL}/auth/complete-profile` without issuing an access token or refresh token cookie.
4. WHEN the Client renders `/auth/complete-profile`, THE Client SHALL display a role selector with exactly two labelled options: "I am a Candidate" (value `CLIENT`) and "I am an Employer/Recruiter" (value `RECRUITER`).
5. WHEN the Client renders `/auth/complete-profile`, THE Client SHALL display a text input labelled "Full Name"; IF the server was able to pass the Google `name` value in a readable way (e.g., URL param), THE Client SHALL pre-populate that input; otherwise the field SHALL be empty but required.
6. WHEN the user submits the `/auth/complete-profile` form, THE Client SHALL send `POST /api/auth/google/complete-profile` with `Content-Type: application/json` body `{ "role": "<CLIENT|RECRUITER>", "fullName": "<trimmed name>" }`.
7. WHEN `POST /api/auth/google/complete-profile` is received, THE AuthServer SHALL read the `pending_oauth` signed cookie and verify it using `COOKIE_SECRET`; IF absent or invalid, THE AuthServer SHALL return HTTP 401 `{ error: 'PENDING_SESSION_EXPIRED' }`.
8. WHEN the `pending_oauth` cookie is valid and `role` is `CLIENT`, THE AuthServer SHALL call `prisma.jobSeekerProfile.create({ data: { userId, fullName } })` within a transaction.
9. WHEN the `pending_oauth` cookie is valid and `role` is `RECRUITER`, THE AuthServer SHALL call `prisma.recruiterProfile.create({ data: { userId, fullName } })` within a transaction.
10. WHEN the profile is created successfully, THE AuthServer SHALL clear the `pending_oauth` cookie (`Max-Age=0`), fetch the updated user with profiles included, call `issueSession(res, user)` to set the refresh cookie, and return HTTP 200 with `{ user: sanitizeUser(user), accessToken }`.
11. WHEN the Client receives HTTP 200 from `POST /api/auth/google/complete-profile`, THE Client SHALL store the `accessToken` in `AuthContext` and navigate to `/client/dashboard` (CLIENT) or `/recruiter/dashboard` (RECRUITER) using `navigate(..., { replace: true })`.

---

### Requirement 6: Session Issuance for Returning Google Users

**User Story:** As a returning Google user with an existing profile, I want to receive a session automatically after Google authentication so that I land on my dashboard without any extra steps.

#### Acceptance Criteria

1. WHEN the user record from Requirement 4 has at least one associated `JobSeekerProfile` or `RecruiterProfile`, THE AuthServer SHALL call `issueSession(res, user)` to set the `refreshToken` httpOnly cookie and obtain an `accessToken`.
2. WHEN `issueSession` completes, THE AuthServer SHALL redirect the browser to `${CLIENT_URL}/auth/callback?token=${accessToken}`.
3. WHEN the Client renders `/auth/callback`, THE Client SHALL extract the `token` query parameter and call `setAccessToken(token)` in `AuthContext`.
4. WHEN `setAccessToken` is called on the callback page, THE Client SHALL call `window.history.replaceState({}, '', '/auth/callback')` to strip the token from the URL before any navigation.
5. WHEN the token is stored, THE Client SHALL navigate using `navigate(dashboardPath, { replace: true })` where `dashboardPath` is `/client/dashboard` for role `CLIENT`, `/recruiter/dashboard` for role `RECRUITER`, and `/admin/dashboard` for role `ADMIN`.
6. IF the `token` query parameter is absent or empty on `/auth/callback`, THE Client SHALL navigate to `/login?error=oauth_no_token` using `navigate(..., { replace: true })`.

---

### Requirement 7: Account Linking Security and Integrity

**User Story:** As a user who registered with email/password and later signs in with Google using the same email, I want my accounts merged automatically so that I have one unified account.

#### Acceptance Criteria

1. WHEN an AccountLink update is performed, THE Prisma call SHALL set only `{ googleId, isVerified: true, lastLoginAt: new Date() }` and SHALL NOT include `passwordHash`, `role`, `email`, `verifyToken`, `resetToken`, or `refreshTokenHash` in the `data` object.
2. WHEN an AccountLink completes, THE AuthServer SHALL proceed to the has-profile check identically to a returning `googleId` match — if a profile exists, issue a session; if not, set `pending_oauth` cookie.
3. IF `prisma.user.findUnique({ where: { googleId } })` returns a record whose `id` differs from the record found by `email`, THE AuthServer SHALL abort without any writes and redirect to `${CLIENT_URL}/login?error=oauth_account_conflict`.
4. ALL Prisma writes for account creation and account linking SHALL be wrapped in `prisma.$transaction([...])` so that any failure rolls back the entire operation.

---

### Requirement 8: Input Validation for Profile Completion

**User Story:** As the system, I want to validate the role-selection form submission so that only well-formed data is written to the database.

#### Acceptance Criteria

1. WHEN `POST /api/auth/google/complete-profile` is received, THE Validator SHALL check that `role` is exactly the string `CLIENT` or `RECRUITER`; IF not, THE Validator SHALL return HTTP 400 with `{ message: "role must be CLIENT or RECRUITER" }`.
2. WHEN `POST /api/auth/google/complete-profile` is received, THE Validator SHALL check that `fullName` is present and is not empty or whitespace-only after trimming; IF not, THE Validator SHALL return HTTP 400 with `{ message: "fullName is required" }`.
3. WHEN `POST /api/auth/google/complete-profile` is received, THE Validator SHALL check that `fullName` after trimming does not exceed 100 characters; IF it does, THE Validator SHALL return HTTP 400 with `{ message: "fullName must not exceed 100 characters" }`.
4. WHEN validation passes, THE AuthServer SHALL use `fullName.trim()` as the value written to the `ProfileRecord`.

---

### Requirement 9: Schema Extension

**User Story:** As a developer, I want the User model to store the Google subject identifier so that Google-authenticated users can be looked up reliably on subsequent sign-ins.

#### Acceptance Criteria

1. THE Prisma `User` model SHALL be updated to include `googleId String? @unique` and an `@@index([googleId])` directive.
2. THE Prisma `User` model SHALL be updated so that `passwordHash` is `String?` (nullable) rather than `String`.
3. WHEN the Prisma migration is applied, it SHALL NOT execute any `DROP TABLE`, `DROP COLUMN`, or `DELETE FROM` statements against the `users` table.
4. WHEN the Prisma migration is applied, the `ALTER TABLE` statement SHALL only add the `googleId` column and alter `passwordHash` to nullable — no other columns SHALL be modified.
5. WHEN the migration is applied to a database with existing user rows, those rows SHALL retain all their existing column values unchanged.

---

### Requirement 10: Frontend SSO Button Wiring

**User Story:** As a user on the Login or Register page, I want the "Continue with Google" button to trigger the real OAuth flow so that I am redirected to Google's consent screen.

#### Acceptance Criteria

1. WHEN the user clicks "Continue with Google" on `LoginPage.jsx`, THE Client SHALL execute `window.location.href = '/api/auth/google'`, causing a full browser navigation rather than an AJAX request.
2. WHEN the user clicks "Continue with Google" on `RegisterPage.jsx`, THE Client SHALL execute `window.location.href = '/api/auth/google'` using the same mechanism.
3. WHEN the "Continue with Google" button is clicked, THE Client SHALL set a boolean state `isGoogleLoading = true`, render a visible spinner or "Signing in…" text on the button, and set the button's `disabled` attribute to `true` until the browser navigates away.
4. THE "Continue with Google" button SHALL render the Google multi-colour SVG `G` icon (red/blue/yellow/green) as the existing asset in the project source, unmodified.

---

### Requirement 11: Error Feedback to the User

**User Story:** As a user whose OAuth flow failed, I want to see a clear, human-readable error message so that I know what went wrong and what to do next.

#### Acceptance Criteria

1. WHEN `LoginPage.jsx` mounts, THE Client SHALL read the `error` query parameter from the URL; IF present and non-empty, THE Client SHALL call `toast.error(OAUTH_ERROR_MESSAGES[errorCode] ?? OAUTH_ERROR_MESSAGES.default)`.
2. THE Client SHALL define the following mapping object `OAUTH_ERROR_MESSAGES`:
   - `oauth_state_mismatch` → `"Sign-in failed: security check did not pass. Please try again."`
   - `oauth_missing_code` → `"Google sign-in was cancelled or incomplete. Please try again."`
   - `oauth_denied` → `"Google sign-in was cancelled. You can continue with email/password instead."`
   - `oauth_token_invalid` → `"Could not verify your Google account. Please try again."`
   - `oauth_no_email` → `"Your Google account did not provide an email address. Please use email/password registration."`
   - `oauth_account_conflict` → `"This Google account is linked to a different TalentMatch AI account. Please sign in with the original account."`
   - `oauth_no_token` → `"Sign-in could not be completed. Please try again."`
   - `default` → `"An unexpected sign-in error occurred. Please try again."`
3. IF the `error` query parameter value does not match any key in `OAUTH_ERROR_MESSAGES`, THE Client SHALL display the `default` message.
4. WHEN the toast is triggered, THE Client SHALL call `window.history.replaceState({}, '', '/login')` to remove the `error` parameter from the URL so a page refresh does not re-trigger the toast.

---

### Requirement 12: Security and Transport

**User Story:** As a security-conscious operator, I want the OAuth integration to follow industry-standard security practices so that user accounts are protected from common OAuth vulnerabilities.

#### Acceptance Criteria

1. THE `GOOGLE_REDIRECT_URI` environment variable SHALL be the sole source of the `redirect_uri` parameter in both the authorization redirect (Requirement 1) and the token exchange call (Requirement 3); THE AuthServer SHALL NOT read `redirect_uri` from any query parameter or request body.
2. THE `oauth_state` cookie SHALL be set with `HttpOnly=true`, `Secure=true`, `SameSite=Lax`, and `Max-Age=600`; a missing `Secure` or `HttpOnly` attribute SHALL be treated as a configuration defect.
3. THE `pending_oauth` cookie SHALL be set with `HttpOnly=true`, `Secure=true`, `SameSite=Strict`, and `Max-Age=900`; a missing `Secure` or `HttpOnly` attribute SHALL be treated as a configuration defect.
4. THE AuthServer SHALL NOT include the raw values of `tokens.access_token`, `tokens.id_token`, `tokens.refresh_token`, or any Google credential string in any `console.log`, `console.error`, `console.warn`, or structured log entry.
5. WHEN `getToken` or `verifyIdToken` throws, THE AuthServer SHALL log `[oauth] Token exchange/verification failed: ${err.message}` and SHALL NOT rethrow; instead it SHALL redirect to `${CLIENT_URL}/login?error=oauth_token_invalid`.
6. THE server-side OAuth handler SHALL be implemented using the official `google-auth-library` npm package; direct HTTP calls to Google token endpoints without the library SHALL NOT be used.
