-- Only apply to RESTORED COPY in an isolated database BEFORE switching bindings.
-- Old permissions may differ from current ones; leave guests suspended.
UPDATE settings SET paused=1 WHERE id=1;
DELETE FROM launches;
DELETE FROM sessions;
DELETE FROM pending;
DELETE FROM invites;
DELETE FROM limits;
