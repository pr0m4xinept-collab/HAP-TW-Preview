-- Additive migration. Existing accounts, session hashes, plans and ACLs remain unchanged.
ALTER TABLE accounts ADD COLUMN username TEXT COLLATE NOCASE;
UPDATE accounts SET username='hap-'||replace(lower(id),'-','') WHERE username IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_username ON accounts(username COLLATE NOCASE) WHERE username IS NOT NULL;
ALTER TABLE pending ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0 CHECK(email_verified IN (0,1));
