# Cloud saves

One private 16-character save code links a character on every device. No email or password.

- `migration.sql` sets up the database (Supabase project `deathroll`, free plan). The browser can call three functions: read, save and replace a code. The table itself is closed, and only a hash of each code is stored.
- `cloud-config.js` holds the public project address and the `sb_publishable_` key. Never put a secret or service key there. Setting it to `null` (and bumping its cache tag) switches cloud saves off without touching anyone's local character.
- `cloud.js` uploads after changes, loads newer progress in the lobby, and asks which copy to keep only when a character was really played on two devices before syncing. Daily contracts resetting does not count.
- Preview and live characters and codes are separate.
- Saves are trusted from the browser, so this is for convenience, not anti-cheat. At most 200 saves of 256 KB each. Free Supabase projects can be paused after a quiet week; local play keeps working, and the project can be resumed from its dashboard.

Tests (from the repository root, with playwright-core and @electric-sql/pglite@0.6.3 installed, CHROME_PATH pointing to Chrome):

    node tests/cloud-db.cjs
    node tests/cloud-sync.cjs
    node tests/character-transfer.cjs
