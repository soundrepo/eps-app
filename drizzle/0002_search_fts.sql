-- Custom SQL migration: Korean-friendly full-text search (FTS5, trigram tokenizer).
-- External-content FTS tables mirror their source tables through triggers, so they never drift.
-- Trigram matching needs >= 3 characters; shorter Korean words use the hangul_search index (LIKE).
CREATE VIRTUAL TABLE `vocabulary_fts` USING fts5(hangul, meaning_ne, content='vocabulary_entries', content_rowid='rowid', tokenize='trigram');
--> statement-breakpoint
CREATE TRIGGER `vocabulary_fts_ai` AFTER INSERT ON `vocabulary_entries` BEGIN
  INSERT INTO vocabulary_fts(rowid, hangul, meaning_ne) VALUES (new.rowid, new.hangul, new.meaning_ne);
END;
--> statement-breakpoint
CREATE TRIGGER `vocabulary_fts_ad` AFTER DELETE ON `vocabulary_entries` BEGIN
  INSERT INTO vocabulary_fts(vocabulary_fts, rowid, hangul, meaning_ne) VALUES ('delete', old.rowid, old.hangul, old.meaning_ne);
END;
--> statement-breakpoint
CREATE TRIGGER `vocabulary_fts_au` AFTER UPDATE OF hangul, meaning_ne ON `vocabulary_entries` BEGIN
  INSERT INTO vocabulary_fts(vocabulary_fts, rowid, hangul, meaning_ne) VALUES ('delete', old.rowid, old.hangul, old.meaning_ne);
  INSERT INTO vocabulary_fts(rowid, hangul, meaning_ne) VALUES (new.rowid, new.hangul, new.meaning_ne);
END;
--> statement-breakpoint
CREATE VIRTUAL TABLE `source_pages_fts` USING fts5(normalized_text, manual_text, content='source_pages', content_rowid='rowid', tokenize='trigram');
--> statement-breakpoint
CREATE TRIGGER `source_pages_fts_ai` AFTER INSERT ON `source_pages` BEGIN
  INSERT INTO source_pages_fts(rowid, normalized_text, manual_text) VALUES (new.rowid, new.normalized_text, new.manual_text);
END;
--> statement-breakpoint
CREATE TRIGGER `source_pages_fts_ad` AFTER DELETE ON `source_pages` BEGIN
  INSERT INTO source_pages_fts(source_pages_fts, rowid, normalized_text, manual_text) VALUES ('delete', old.rowid, old.normalized_text, old.manual_text);
END;
--> statement-breakpoint
CREATE TRIGGER `source_pages_fts_au` AFTER UPDATE OF normalized_text, manual_text ON `source_pages` BEGIN
  INSERT INTO source_pages_fts(source_pages_fts, rowid, normalized_text, manual_text) VALUES ('delete', old.rowid, old.normalized_text, old.manual_text);
  INSERT INTO source_pages_fts(rowid, normalized_text, manual_text) VALUES (new.rowid, new.normalized_text, new.manual_text);
END;
