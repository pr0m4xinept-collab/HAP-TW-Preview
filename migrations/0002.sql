ALTER TABLE pending ADD COLUMN purpose TEXT NOT NULL DEFAULT 'login' CHECK(purpose IN ('login','invite','recover','recover_verified'));
CREATE TABLE IF NOT EXISTS plan_revisions (
  pid TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  version INTEGER NOT NULL, title TEXT NOT NULL, world TEXT NOT NULL,
  content TEXT NOT NULL, updated INTEGER NOT NULL,
  PRIMARY KEY(pid,version)
);
INSERT OR IGNORE INTO plan_revisions(pid,version,title,world,content,updated) SELECT id,version,title,world,content,updated FROM plans;
CREATE TRIGGER IF NOT EXISTS hap_plan_revision_insert AFTER INSERT ON plans BEGIN
  INSERT INTO plan_revisions(pid,version,title,world,content,updated)
  VALUES(NEW.id,NEW.version,NEW.title,NEW.world,NEW.content,NEW.updated);
END;
CREATE TRIGGER IF NOT EXISTS hap_plan_revision_update AFTER UPDATE OF version ON plans WHEN NEW.version>OLD.version BEGIN
  INSERT INTO plan_revisions(pid,version,title,world,content,updated)
  VALUES(NEW.id,NEW.version,NEW.title,NEW.world,NEW.content,NEW.updated);
END;
