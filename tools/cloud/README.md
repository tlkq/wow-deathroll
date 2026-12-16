# Optional character sync

Local characters and downloads work without any cloud account. The preview integration stays dormant with a null config. Live only has local backups.

1. Use a new, dedicated **free** Supabase project. Apply migration.sql through its SQL editor or migration API. No dashboard user IDs or secrets belong in the game.
2. Enable email sign-in with email verification. Configure a custom SMTP sender or Send Email hook with a verified sender address. Default hosted delivery is restricted to project team members. Set the Magic Link and Confirm Signup templates to include the one-time code `{{ .Token }}`. Check delivery to a non-team test address. Set the production site URL and restrict allowed redirects to the game.
3. Set preview/cloud-config.js to `window.DR_CLOUD_CONFIG = {url: 'https://PROJECT.supabase.co', key: 'sb_publishable_...'};` using only the public project URL and publishable key. Bump the cloud-config.js cache tag. Never use a service-role, secret, or personal token.
4. Download a character backup first. In preview, link a disposable character from Profile → Account. On a second browser use Sign In → Cloud character. Restore the verified save. Verify a regular and Daily run, saved perks, cosmetics, PIN exclusion, recovery and a concurrent edit. Check the Supabase security advisors and test a second identity cannot read the first. Do not use production progress in the sandbox.
5. Only after approval and real-device testing, promote the preview app.js, cloud.js, cloud-config.js and supabase-auth.js and corresponding deferred script order and cache tags into the live index. Preserve the live header, home link, compact layout, and local storage keys. Production characters use a separate namespace and must be linked from their original browser. Setting the config to null and bumping the tag disables cloud access without deleting saves.

The service allows one character per verified user per environment. It prevents accidental cross-character replacement and uses revision-checked writes. Gameplay is still client-authoritative. The save checksum is for corruption detection, not anti-cheat. A browser with access to a persistent session is trusted. Keep a local PIN on shared devices and sign out. Signing out does not erase local characters or downloaded files.

Run the SQL checks with `node tests/cloud-db.cjs` after installing @electric-sql/pglite@0.6.3. The vendored browser auth client was built with esbuild from @supabase/auth-js@2.120.1, using an IIFE entry that imports AuthClient and assigns window.DRAuth. Its MIT license is included.

## Browser regressions

Run from the checkout root with Node, playwright-core, @electric-sql/pglite@0.6.3, and CHROME_PATH pointing to Chrome. Run `node tests/character-transfer.cjs` for file transfers and `node tests/cloud-sync.cjs` for linking, synchronization, stale edits, resolution, PIN handling, and automatic pulls. Tests use isolated browser contexts, synthetic identities, mocked email and HTTP, and the actual migration on local PostgreSQL. They do not verify a hosted sender.
