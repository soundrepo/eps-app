CREATE TABLE `client_events` (
	`id` text PRIMARY KEY NOT NULL,
	`profile_id` text NOT NULL,
	`kind` text NOT NULL,
	`received_at` integer NOT NULL,
	FOREIGN KEY (`profile_id`) REFERENCES `learner_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "client_events_kind_ck" CHECK(kind IN ('review_rating', 'game_result'))
);
--> statement-breakpoint
CREATE INDEX `client_events_received_ix` ON `client_events` (`received_at`);