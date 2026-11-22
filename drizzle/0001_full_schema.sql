CREATE TABLE `attempt_items` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`section_id` text NOT NULL,
	`position` integer NOT NULL,
	`question_id` text,
	`question_version` integer NOT NULL,
	`snapshot` text NOT NULL,
	`selected_option` integer,
	`client_seq` integer DEFAULT 0 NOT NULL,
	`is_correct` integer,
	`marked` integer DEFAULT false NOT NULL,
	`first_seen_at` integer,
	`answered_at` integer,
	`time_spent_ms` integer DEFAULT 0 NOT NULL,
	`audio_plays` integer DEFAULT 0 NOT NULL,
	`audio_errors` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`attempt_id`) REFERENCES `test_attempts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`section_id`) REFERENCES `attempt_sections`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "attempt_items_selected_ck" CHECK("attempt_items"."selected_option" IS NULL OR "attempt_items"."selected_option" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attempt_items_pos_uq` ON `attempt_items` (`attempt_id`,`position`);--> statement-breakpoint
CREATE INDEX `attempt_items_question_ix` ON `attempt_items` (`question_id`);--> statement-breakpoint
CREATE TABLE `attempt_sections` (
	`id` text PRIMARY KEY NOT NULL,
	`attempt_id` text NOT NULL,
	`section` text NOT NULL,
	`sort_order` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`duration_sec` integer NOT NULL,
	`started_at` integer,
	`deadline_at` integer,
	`ended_at` integer,
	`score_points` integer,
	`correct_count` integer,
	FOREIGN KEY (`attempt_id`) REFERENCES `test_attempts`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "attempt_sections_section_ck" CHECK(section IN ('reading', 'listening')),
	CONSTRAINT "attempt_sections_status_ck" CHECK(status IN ('pending', 'active', 'completed', 'expired'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attempt_sections_order_uq` ON `attempt_sections` (`attempt_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `bookmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "bookmarks_entity_ck" CHECK(entity_type IN ('vocabulary', 'grammar', 'expression', 'dialogue', 'pronunciation', 'info', 'question', 'lesson'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `bookmarks_uq` ON `bookmarks` (`profile_id`,`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `chapters` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text,
	`part` text NOT NULL,
	`volume` text,
	`number` integer,
	`title_ko` text NOT NULL,
	`title_ne` text NOT NULL,
	`page_from` integer,
	`page_to` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`origin` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chapters_part_ck" CHECK(part IN ('basics', 'daily', 'workplace', 'culture', 'other')),
	CONSTRAINT "chapters_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "chapters_pages_ck" CHECK("chapters"."page_from" IS NULL OR "chapters"."page_to" IS NULL OR "chapters"."page_from" <= "chapters"."page_to")
);
--> statement-breakpoint
CREATE INDEX `chapters_part_ix` ON `chapters` (`part`,`sort_order`);--> statement-breakpoint
CREATE TABLE `content_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`version` integer NOT NULL,
	`action` text NOT NULL,
	`snapshot` text NOT NULL,
	`actor_name` text,
	`note` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "content_revisions_entity_ck" CHECK(entity_type IN ('vocabulary', 'grammar', 'expression', 'dialogue', 'pronunciation', 'info', 'question', 'lesson')),
	CONSTRAINT "content_revisions_action_ck" CHECK(action IN ('created', 'edited', 'submitted', 'approved', 'published', 'rejected', 'archived', 'imported', 'restored'))
);
--> statement-breakpoint
CREATE INDEX `content_revisions_entity_ix` ON `content_revisions` (`entity_type`,`entity_id`,`version`);--> statement-breakpoint
CREATE TABLE `content_source_refs` (
	`id` text PRIMARY KEY NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`document_id` text NOT NULL,
	`page_from` integer NOT NULL,
	`page_to` integer,
	`lesson_id` text,
	`note` text,
	FOREIGN KEY (`document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "content_source_refs_entity_ck" CHECK(entity_type IN ('vocabulary', 'grammar', 'expression', 'dialogue', 'pronunciation', 'info', 'question', 'lesson')),
	CONSTRAINT "content_source_refs_pages_ck" CHECK("content_source_refs"."page_from" >= 1 AND ("content_source_refs"."page_to" IS NULL OR "content_source_refs"."page_to" >= "content_source_refs"."page_from"))
);
--> statement-breakpoint
CREATE INDEX `content_source_refs_entity_ix` ON `content_source_refs` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `content_source_refs_doc_page_ix` ON `content_source_refs` (`document_id`,`page_from`);--> statement-breakpoint
CREATE TABLE `content_tags` (
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`tag_id` text NOT NULL,
	PRIMARY KEY(`entity_type`, `entity_id`, `tag_id`),
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "content_tags_entity_ck" CHECK(entity_type IN ('vocabulary', 'grammar', 'expression', 'dialogue', 'pronunciation', 'info', 'question', 'lesson'))
);
--> statement-breakpoint
CREATE TABLE `daily_goals` (
	`profile_id` text NOT NULL,
	`local_date` text NOT NULL,
	`target_minutes` integer NOT NULL,
	`target_reviews` integer DEFAULT 0 NOT NULL,
	`achieved_minutes` integer DEFAULT 0 NOT NULL,
	`achieved_reviews` integer DEFAULT 0 NOT NULL,
	`completed_at` integer,
	PRIMARY KEY(`profile_id`, `local_date`),
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `dialogue_lines` (
	`id` text PRIMARY KEY NOT NULL,
	`dialogue_id` text NOT NULL,
	`position` integer NOT NULL,
	`speaker_label` text NOT NULL,
	`text_ko` text NOT NULL,
	`text_ne` text DEFAULT '' NOT NULL,
	`start_ms` integer,
	`end_ms` integer,
	FOREIGN KEY (`dialogue_id`) REFERENCES `dialogues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dialogue_lines_pos_uq` ON `dialogue_lines` (`dialogue_id`,`position`);--> statement-breakpoint
CREATE TABLE `dialogues` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`title_ko` text NOT NULL,
	`title_ne` text DEFAULT '' NOT NULL,
	`context_ne` text,
	`audio_asset_id` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`audio_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "dialogues_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "dialogues_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "dialogues_version_ck" CHECK("dialogues"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `dialogues_status_ix` ON `dialogues` (`status`);--> statement-breakpoint
CREATE INDEX `dialogues_lesson_ix` ON `dialogues` (`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `dialogues_external_key_uq` ON `dialogues` (`external_key`);--> statement-breakpoint
CREATE TABLE `exam_template_sections` (
	`id` text PRIMARY KEY NOT NULL,
	`template_id` text NOT NULL,
	`section` text NOT NULL,
	`sort_order` integer NOT NULL,
	`question_count` integer NOT NULL,
	`duration_sec` integer NOT NULL,
	`points_per_question` integer NOT NULL,
	`family_quotas` text,
	FOREIGN KEY (`template_id`) REFERENCES `exam_templates`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "exam_template_sections_section_ck" CHECK(section IN ('reading', 'listening')),
	CONSTRAINT "exam_template_sections_positive_ck" CHECK("exam_template_sections"."question_count" > 0 AND "exam_template_sections"."duration_sec" > 0 AND "exam_template_sections"."points_per_question" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exam_template_sections_uq` ON `exam_template_sections` (`template_id`,`section`);--> statement-breakpoint
CREATE TABLE `exam_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`name_ne` text NOT NULL,
	`presentation` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`options_per_question` integer DEFAULT 4 NOT NULL,
	`rules` text NOT NULL,
	`verification` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "exam_templates_presentation_ck" CHECK(presentation IN ('ubt', 'cbt')),
	CONSTRAINT "exam_templates_options_ck" CHECK("exam_templates"."options_per_question" = 4)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `exam_templates_key_uq` ON `exam_templates` (`key`);--> statement-breakpoint
CREATE TABLE `expressions` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`korean` text NOT NULL,
	`nepali` text DEFAULT '' NOT NULL,
	`situation_ne` text,
	`audio_asset_id` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`audio_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "expressions_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "expressions_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "expressions_version_ck" CHECK("expressions"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `expressions_status_ix` ON `expressions` (`status`);--> statement-breakpoint
CREATE INDEX `expressions_lesson_ix` ON `expressions` (`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `expressions_external_key_uq` ON `expressions` (`external_key`);--> statement-breakpoint
CREATE TABLE `extraction_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`kind` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`total` integer DEFAULT 0 NOT NULL,
	`processed` integer DEFAULT 0 NOT NULL,
	`last_page` integer,
	`heartbeat_at` integer,
	`error` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	FOREIGN KEY (`document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "extraction_jobs_kind_ck" CHECK(kind IN ('extract_text', 'detect_candidates', 'propose_structure')),
	CONSTRAINT "extraction_jobs_status_ck" CHECK(status IN ('queued', 'running', 'completed', 'failed', 'interrupted', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `extraction_jobs_status_ix` ON `extraction_jobs` (`status`);--> statement-breakpoint
CREATE TABLE `grammar_examples` (
	`id` text PRIMARY KEY NOT NULL,
	`pattern_id` text NOT NULL,
	`position` integer NOT NULL,
	`korean` text NOT NULL,
	`nepali` text NOT NULL,
	FOREIGN KEY (`pattern_id`) REFERENCES `grammar_patterns`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grammar_examples_pos_uq` ON `grammar_examples` (`pattern_id`,`position`);--> statement-breakpoint
CREATE TABLE `grammar_patterns` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`pattern` text NOT NULL,
	`title_ne` text DEFAULT '' NOT NULL,
	`meaning_ne` text DEFAULT '' NOT NULL,
	`form_ne` text DEFAULT '[]' NOT NULL,
	`explanation_ne` text DEFAULT '' NOT NULL,
	`mistakes` text DEFAULT '[]' NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "grammar_level_ck" CHECK("grammar_patterns"."level" BETWEEN 1 AND 3),
	CONSTRAINT "grammar_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "grammar_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "grammar_version_ck" CHECK("grammar_patterns"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `grammar_status_ix` ON `grammar_patterns` (`status`);--> statement-breakpoint
CREATE INDEX `grammar_lesson_ix` ON `grammar_patterns` (`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `grammar_external_key_uq` ON `grammar_patterns` (`external_key`);--> statement-breakpoint
CREATE TABLE `import_batches` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`file_sha256` text,
	`schema_version` integer NOT NULL,
	`summary` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "import_batches_kind_ck" CHECK(kind IN ('content_package', 'backup', 'demo_seed'))
);
--> statement-breakpoint
CREATE TABLE `info_topics` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`title_ko` text,
	`title_ne` text NOT NULL,
	`body_ne` text DEFAULT '' NOT NULL,
	`category` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "info_category_ck" CHECK(category IN ('culture', 'practical_life', 'workplace', 'safety')),
	CONSTRAINT "info_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "info_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "info_version_ck" CHECK("info_topics"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `info_status_ix` ON `info_topics` (`status`);--> statement-breakpoint
CREATE INDEX `info_lesson_ix` ON `info_topics` (`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `info_external_key_uq` ON `info_topics` (`external_key`);--> statement-breakpoint
CREATE TABLE `learner_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text,
	`timezone` text DEFAULT 'Asia/Kathmandu' NOT NULL,
	`exam_date` text,
	`target_sector` text,
	`daily_goal_minutes` integer DEFAULT 20 NOT NULL,
	`study_preferences` text DEFAULT '{"translationDefault":true,"romanization":false}' NOT NULL,
	`onboarding_completed_at` integer,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "learner_profiles_sector_ck" CHECK("learner_profiles"."target_sector" IS NULL OR target_sector IN ('manufacturing', 'agriculture', 'construction', 'other')),
	CONSTRAINT "learner_profiles_goal_ck" CHECK("learner_profiles"."daily_goal_minutes" BETWEEN 5 AND 600),
	CONSTRAINT "learner_profiles_exam_date_ck" CHECK("learner_profiles"."exam_date" IS NULL OR "learner_profiles"."exam_date" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);
--> statement-breakpoint
CREATE TABLE `lesson_progress` (
	`profile_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`status` text DEFAULT 'not_started' NOT NULL,
	`percent` integer DEFAULT 0 NOT NULL,
	`last_position` text,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	PRIMARY KEY(`profile_id`, `lesson_id`),
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "lesson_progress_status_ck" CHECK(status IN ('not_started', 'in_progress', 'done')),
	CONSTRAINT "lesson_progress_percent_ck" CHECK("lesson_progress"."percent" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE `lesson_topics` (
	`lesson_id` text NOT NULL,
	`topic_id` text NOT NULL,
	PRIMARY KEY(`lesson_id`, `topic_id`),
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `lessons` (
	`id` text PRIMARY KEY NOT NULL,
	`chapter_id` text NOT NULL,
	`number` integer NOT NULL,
	`title_ko` text NOT NULL,
	`title_ne` text NOT NULL,
	`summary_ne` text,
	`objectives_ne` text DEFAULT '[]' NOT NULL,
	`page_from` integer,
	`page_to` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "lessons_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "lessons_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "lessons_version_ck" CHECK("lessons"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `lessons_chapter_ix` ON `lessons` (`chapter_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `lessons_status_ix` ON `lessons` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `lessons_external_key_uq` ON `lessons` (`external_key`);--> statement-breakpoint
CREATE TABLE `media_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`storage_key` text NOT NULL,
	`mime` text NOT NULL,
	`byte_size` integer NOT NULL,
	`sha256` text NOT NULL,
	`duration_ms` integer,
	`width` integer,
	`height` integer,
	`original_filename` text,
	`document_id` text,
	`track_number` integer,
	`mapped_pages` text DEFAULT '[]' NOT NULL,
	`mapping_status` text DEFAULT 'none' NOT NULL,
	`origin` text NOT NULL,
	`attribution` text,
	`licence_note` text,
	`permission_status` text DEFAULT 'unknown' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "media_assets_kind_ck" CHECK(kind IN ('audio', 'image')),
	CONSTRAINT "media_assets_mapping_ck" CHECK(mapping_status IN ('none', 'proposed', 'confirmed')),
	CONSTRAINT "media_assets_origin_ck" CHECK(origin IN ('official_textbook', 'user_recorded', 'app_created', 'demo_synthetic')),
	CONSTRAINT "media_assets_permission_ck" CHECK(permission_status IN ('unknown', 'personal_use', 'permitted', 'restricted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_assets_sha256_uq` ON `media_assets` (`sha256`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_assets_doc_track_uq` ON `media_assets` (`document_id`,`track_number`);--> statement-breakpoint
CREATE TABLE `mistakes` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`question_id` text NOT NULL,
	`last_attempt_item_id` text,
	`times_wrong` integer DEFAULT 1 NOT NULL,
	`consecutive_correct` integer DEFAULT 0 NOT NULL,
	`first_wrong_at` integer NOT NULL,
	`last_wrong_at` integer NOT NULL,
	`resolved_at` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`last_attempt_item_id`) REFERENCES `attempt_items`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mistakes_question_uq` ON `mistakes` (`profile_id`,`question_id`);--> statement-breakpoint
CREATE TABLE `profile_achievements` (
	`profile_id` text NOT NULL,
	`achievement_key` text NOT NULL,
	`earned_at` integer NOT NULL,
	`context` text,
	PRIMARY KEY(`profile_id`, `achievement_key`),
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `pronunciation_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`rule_key` text NOT NULL,
	`title_ne` text NOT NULL,
	`explanation_ne` text DEFAULT '' NOT NULL,
	`examples` text DEFAULT '[]' NOT NULL,
	`audio_asset_id` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`audio_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "pronunciation_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "pronunciation_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "pronunciation_version_ck" CHECK("pronunciation_notes"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `pronunciation_status_ix` ON `pronunciation_notes` (`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `pronunciation_external_key_uq` ON `pronunciation_notes` (`external_key`);--> statement-breakpoint
CREATE TABLE `question_options` (
	`id` text PRIMARY KEY NOT NULL,
	`question_id` text NOT NULL,
	`position` integer NOT NULL,
	`text_ko` text,
	`text_ne` text,
	`image_asset_id` text,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`image_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "question_options_pos_ck" CHECK("question_options"."position" BETWEEN 1 AND 4),
	CONSTRAINT "question_options_content_ck" CHECK("question_options"."text_ko" IS NOT NULL OR "question_options"."image_asset_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `question_options_pos_uq` ON `question_options` (`question_id`,`position`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`topic_id` text,
	`section` text NOT NULL,
	`family` text NOT NULL,
	`stem_ko` text NOT NULL,
	`passage_ko` text,
	`transcript_ko` text,
	`stem_ne` text,
	`image_asset_id` text,
	`audio_asset_id` text,
	`audio_start_ms` integer,
	`audio_end_ms` integer,
	`correct_option` integer NOT NULL,
	`explanation_ne` text DEFAULT '' NOT NULL,
	`skill_note_ne` text,
	`difficulty` integer DEFAULT 2 NOT NULL,
	`sector` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`image_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`audio_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "questions_section_ck" CHECK(section IN ('reading', 'listening')),
	CONSTRAINT "questions_family_ck" CHECK(family IN ('picture_description', 'vocab_grammar', 'practical_info', 'comprehension', 'sound_number', 'visual_prompt', 'conversation', 'short_story')),
	CONSTRAINT "questions_correct_ck" CHECK("questions"."correct_option" BETWEEN 1 AND 4),
	CONSTRAINT "questions_difficulty_ck" CHECK("questions"."difficulty" BETWEEN 1 AND 5),
	CONSTRAINT "questions_audio_clip_ck" CHECK("questions"."audio_start_ms" IS NULL OR "questions"."audio_end_ms" IS NULL OR "questions"."audio_start_ms" < "questions"."audio_end_ms"),
	CONSTRAINT "questions_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "questions_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "questions_version_ck" CHECK("questions"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `questions_pick_ix` ON `questions` (`section`,`family`,`status`);--> statement-breakpoint
CREATE INDEX `questions_lesson_ix` ON `questions` (`lesson_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `questions_external_key_uq` ON `questions` (`external_key`);--> statement-breakpoint
CREATE TABLE `review_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`item_type` text NOT NULL,
	`item_id` text NOT NULL,
	`direction` text DEFAULT 'none' NOT NULL,
	`due` integer NOT NULL,
	`stability` real DEFAULT 0 NOT NULL,
	`difficulty` real DEFAULT 0 NOT NULL,
	`elapsed_days` integer DEFAULT 0 NOT NULL,
	`scheduled_days` integer DEFAULT 0 NOT NULL,
	`learning_steps` integer DEFAULT 0 NOT NULL,
	`reps` integer DEFAULT 0 NOT NULL,
	`lapses` integer DEFAULT 0 NOT NULL,
	`state` integer DEFAULT 0 NOT NULL,
	`last_review` integer,
	`suspended` integer DEFAULT false NOT NULL,
	`created_from` text DEFAULT 'lesson' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "review_cards_type_ck" CHECK(item_type IN ('vocabulary', 'grammar', 'expression', 'question')),
	CONSTRAINT "review_cards_direction_ck" CHECK(direction IN ('ko_ne', 'ne_ko', 'none')),
	CONSTRAINT "review_cards_origin_ck" CHECK(created_from IN ('lesson', 'mistake', 'manual'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `review_cards_item_uq` ON `review_cards` (`profile_id`,`item_type`,`item_id`,`direction`);--> statement-breakpoint
CREATE INDEX `review_cards_due_ix` ON `review_cards` (`profile_id`,`due`);--> statement-breakpoint
CREATE TABLE `review_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`rating` integer NOT NULL,
	`state_before` integer NOT NULL,
	`due_before` integer NOT NULL,
	`reviewed_at` integer NOT NULL,
	`response_ms` integer,
	`source` text DEFAULT 'srs' NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `review_cards`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "review_logs_rating_ck" CHECK("review_logs"."rating" BETWEEN 1 AND 4),
	CONSTRAINT "review_logs_source_ck" CHECK(source IN ('srs', 'game', 'exam'))
);
--> statement-breakpoint
CREATE INDEX `review_logs_card_ix` ON `review_logs` (`card_id`,`reviewed_at`);--> statement-breakpoint
CREATE TABLE `source_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`edition` text,
	`volume_label` text,
	`publisher` text,
	`languages` text DEFAULT '[]' NOT NULL,
	`licence_note` text,
	`permission_status` text DEFAULT 'unknown' NOT NULL,
	`attribution` text,
	`original_filename` text NOT NULL,
	`storage_key` text NOT NULL,
	`sha256` text NOT NULL,
	`byte_size` integer NOT NULL,
	`page_count` integer,
	`pdf_meta` text,
	`page_label_offset` integer DEFAULT 0 NOT NULL,
	`book_profile_key` text,
	`extraction_status` text DEFAULT 'pending' NOT NULL,
	`notes` text,
	`imported_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	CONSTRAINT "source_documents_permission_ck" CHECK(permission_status IN ('unknown', 'personal_use', 'permitted', 'restricted')),
	CONSTRAINT "source_documents_extraction_ck" CHECK(extraction_status IN ('pending', 'running', 'completed', 'partial', 'failed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `source_documents_sha256_uq` ON `source_documents` (`sha256`);--> statement-breakpoint
CREATE TABLE `source_pages` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`page_number` integer NOT NULL,
	`printed_label` text,
	`page_kind` text,
	`page_kind_confirmed` integer DEFAULT false NOT NULL,
	`audio_tracks` text DEFAULT '[]' NOT NULL,
	`raw_text` text,
	`normalized_text` text,
	`text_items` text,
	`char_count` integer DEFAULT 0 NOT NULL,
	`hangul_count` integer DEFAULT 0 NOT NULL,
	`devanagari_count` integer DEFAULT 0 NOT NULL,
	`latin_count` integer DEFAULT 0 NOT NULL,
	`replacement_count` integer DEFAULT 0 NOT NULL,
	`pua_count` integer DEFAULT 0 NOT NULL,
	`image_ops` integer DEFAULT 0 NOT NULL,
	`quality` text DEFAULT 'pending' NOT NULL,
	`quality_reasons` text DEFAULT '[]' NOT NULL,
	`extraction_error` text,
	`extractor_version` text,
	`review_status` text DEFAULT 'unreviewed' NOT NULL,
	`manual_text` text,
	`reviewed_at` integer,
	FOREIGN KEY (`document_id`) REFERENCES `source_documents`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "source_pages_page_ck" CHECK("source_pages"."page_number" >= 1),
	CONSTRAINT "source_pages_kind_ck" CHECK("source_pages"."page_kind" IS NULL OR page_kind IN ('front_matter', 'hangul', 'chapter_opener', 'vocabulary', 'grammar', 'conversation', 'culture', 'reading_practice', 'listening_practice', 'answers', 'scripts', 'vocab_index', 'exam_info', 'blank', 'other')),
	CONSTRAINT "source_pages_quality_ck" CHECK(quality IN ('pending', 'ok', 'blank', 'low_text', 'no_text', 'garbled', 'error')),
	CONSTRAINT "source_pages_review_ck" CHECK(review_status IN ('unreviewed', 'confirmed', 'needs_ocr', 'manual_text', 'ignored'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `source_pages_doc_page_uq` ON `source_pages` (`document_id`,`page_number`);--> statement-breakpoint
CREATE INDEX `source_pages_doc_quality_ix` ON `source_pages` (`document_id`,`quality`);--> statement-breakpoint
CREATE INDEX `source_pages_doc_review_ix` ON `source_pages` (`document_id`,`review_status`);--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`activity` text NOT NULL,
	`ref_type` text,
	`ref_id` text,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`active_ms` integer DEFAULT 0 NOT NULL,
	`local_date` text NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "study_sessions_activity_ck" CHECK(activity IN ('lesson', 'review', 'game', 'exam', 'listening', 'other'))
);
--> statement-breakpoint
CREATE INDEX `study_sessions_day_ix` ON `study_sessions` (`profile_id`,`local_date`);--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`label_ne` text NOT NULL,
	`kind` text DEFAULT 'general' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tags_slug_uq` ON `tags` (`slug`);--> statement-breakpoint
CREATE TABLE `test_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`template_id` text,
	`template_snapshot` text NOT NULL,
	`kind` text NOT NULL,
	`mode` text NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`submit_reason` text,
	`seed` integer NOT NULL,
	`filters` text DEFAULT '{}' NOT NULL,
	`started_at` integer NOT NULL,
	`submitted_at` integer,
	`score_points` integer,
	`max_points` integer NOT NULL,
	`correct_count` integer,
	`incorrect_count` integer,
	`unanswered_count` integer,
	`time_used_ms` integer,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`template_id`) REFERENCES `exam_templates`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "test_attempts_kind_ck" CHECK(kind IN ('full_mock', 'reading', 'listening', 'topic', 'random', 'bookmarked', 'mistakes')),
	CONSTRAINT "test_attempts_mode_ck" CHECK(mode IN ('exam', 'practice')),
	CONSTRAINT "test_attempts_status_ck" CHECK(status IN ('in_progress', 'submitted', 'abandoned')),
	CONSTRAINT "test_attempts_reason_ck" CHECK("test_attempts"."submit_reason" IS NULL OR submit_reason IN ('user', 'timeout', 'recovered')),
	CONSTRAINT "test_attempts_submitted_ck" CHECK(("test_attempts"."status" = 'submitted') = ("test_attempts"."submitted_at" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `test_attempts_profile_ix` ON `test_attempts` (`profile_id`,`status`,`started_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `test_attempts_one_active_mock_uq` ON `test_attempts` (`profile_id`) WHERE status = 'in_progress' AND kind = 'full_mock';--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name_ne` text NOT NULL,
	`name_ko` text,
	`category` text NOT NULL,
	`sector` text,
	`origin` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "topics_category_ck" CHECK(category IN ('daily_life', 'workplace', 'safety', 'culture', 'sector')),
	CONSTRAINT "topics_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topics_slug_uq` ON `topics` (`slug`);--> statement-breakpoint
CREATE TABLE `useful_links` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`label_ne` text NOT NULL,
	`description_ne` text NOT NULL,
	`url` text NOT NULL,
	`last_checked_on` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "useful_links_owner_ck" CHECK(owner IN ('nepal_eps', 'hrdk')),
	CONSTRAINT "useful_links_https_ck" CHECK("useful_links"."url" LIKE 'https://%')
);
--> statement-breakpoint
CREATE TABLE `vocabulary_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`lesson_id` text,
	`topic_id` text,
	`hangul` text NOT NULL,
	`hangul_search` text NOT NULL,
	`meaning_ne` text DEFAULT '' NOT NULL,
	`gloss_en` text,
	`part_of_speech` text DEFAULT 'other' NOT NULL,
	`vocab_group` text,
	`example_ko` text,
	`example_ne` text,
	`notes_ne` text,
	`audio_asset_id` text,
	`image_asset_id` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`origin` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`external_key` text,
	`import_batch_id` text,
	`revision_of_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`audio_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`image_asset_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "vocabulary_pos_ck" CHECK(part_of_speech IN ('noun', 'verb', 'adjective', 'adverb', 'expression', 'particle', 'number', 'other')),
	CONSTRAINT "vocabulary_status_ck" CHECK(status IN ('draft', 'in_review', 'published', 'rejected', 'archived')),
	CONSTRAINT "vocabulary_origin_ck" CHECK(origin IN ('source_extracted', 'source_authored', 'manual_original', 'demo')),
	CONSTRAINT "vocabulary_version_ck" CHECK("vocabulary_entries"."version" >= 1)
);
--> statement-breakpoint
CREATE INDEX `vocabulary_status_ix` ON `vocabulary_entries` (`status`);--> statement-breakpoint
CREATE INDEX `vocabulary_lesson_ix` ON `vocabulary_entries` (`lesson_id`);--> statement-breakpoint
CREATE INDEX `vocabulary_search_ix` ON `vocabulary_entries` (`hangul_search`);--> statement-breakpoint
CREATE UNIQUE INDEX `vocabulary_external_key_uq` ON `vocabulary_entries` (`external_key`);--> statement-breakpoint
CREATE TABLE `word_list_items` (
	`list_id` text NOT NULL,
	`vocabulary_id` text NOT NULL,
	`added_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	PRIMARY KEY(`list_id`, `vocabulary_id`),
	FOREIGN KEY (`list_id`) REFERENCES `word_lists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vocabulary_id`) REFERENCES `vocabulary_entries`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `word_lists` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`name` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `xp_events` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`kind` text NOT NULL,
	`points` integer NOT NULL,
	`ref_key` text NOT NULL,
	`local_date` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsec') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `xp_events_ref_uq` ON `xp_events` (`ref_key`);--> statement-breakpoint
CREATE INDEX `xp_events_day_ix` ON `xp_events` (`profile_id`,`local_date`);