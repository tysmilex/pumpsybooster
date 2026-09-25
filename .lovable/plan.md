# Secure sign-in and sign-up

## What will change
- Keep email/password sign-in simple: a correct email and password grant access.
- Add email sign-up with display name, strong password validation, and a six-digit verification-code step.
- Add resend-code and change-email actions, with clear success and error states.
- Enable Google account sign-up/sign-in through the managed Google flow.
- Create and protect one customer profile for every new email or Google account.
- Redirect authenticated users into the Services page and prevent unverified email accounts from entering protected pages.

## Security
- Require email verification and keep automatic email confirmation disabled.
- Enable compromised-password screening and require the current password for signed-in password changes.
- Store profile details under row-level access rules so each customer can only read or edit their own profile; admins retain their existing customer-management access.
- Preserve the existing separate role system and avoid storing roles in profiles.

## Verification
- Check sign-up, code verification, resend, sign-in, Google-button handling, protected-page redirects, and mobile/desktop layout.
- Confirm all public pages retain unique Engageflow metadata and the app finishes with a clean build.

## Current blocker
- The hosted database is paused. The interface can be completed now, but the profile migration, Google activation, and final live authentication test require the database to be resumed.
