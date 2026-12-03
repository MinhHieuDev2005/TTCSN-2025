# Profile security

When upgrading an existing schema that lacks `users.password_configured`, select
the application database and run [the profile security migration](../CreaTShop-server/creatshop/database/20261116-profile-security.sql)
before starting with `ddl-auto=validate`.
The migration is repeatable and only adds the nullable `users.password_configured`
column. It does not change existing users, password hashes, identities or orders.

New password registrations record `true`; new social registrations record `false`.
Linking an external provider never changes this value. Existing accounts keep
`NULL`: an account without social identities can use its existing password form;
an account with identities gets neutral guidance and can still change a known
local password. We deliberately do not infer signup origin from generated-looking
usernames. A successful password change records `true` and invalidates old JWTs.

## Personal information

The storefront signup form submits first name, last name, username, password and
email. The profile form lets customers edit their names and optional phone
number. It reads `GET /api/v1/users/me` and saves through `PUT /api/v1/users`.

For legacy clients, `POST /api/v1/users` accepts optional `phoneNumber` and
`dateOfBirth`. `PUT /api/v1/users` also accepts both fields. Omitting either field
or sending `null` on update keeps its stored value. Send an empty string to clear
the phone number. A nonblank phone number must start with `0` and contain 10 to
15 digits after trimming. Send an optional birth date as `YYYY-MM-DD`.
Email is read-only. The update API accepts the exact stored email for old
clients and rejects the complete update if the email differs.
Email changes and setting/resetting a social-only password remain unavailable
until an ownership-verification and recent-reauthentication flow is implemented.

Run `scripts/test-backend.ps1` and `scripts/test-mysql.ps1` from the repository
root. Run `node tests/profile.browser.mjs`, `node tests/customer.browser.mjs`
and `node tests/socialLinks.browser.mjs` from `CreaTShop-Client`.
