CREATE TABLE `pilots` (
	`room` text NOT NULL,
	`slot` integer NOT NULL,
	`ticket` text NOT NULL,
	`name` text NOT NULL,
	`seen` integer NOT NULL,
	`spec` integer NOT NULL,
	`ready` integer DEFAULT 0 NOT NULL,
	`retired` integer DEFAULT 0 NOT NULL,
	`direct` integer DEFAULT 0 NOT NULL,
	`link` text DEFAULT '' NOT NULL,
	`offer` text DEFAULT '' NOT NULL,
	`answer` text DEFAULT '' NOT NULL,
	`ack` integer DEFAULT 0 NOT NULL,
	`journal` text DEFAULT '' NOT NULL,
	PRIMARY KEY(`room`, `slot`),
	FOREIGN KEY (`room`) REFERENCES `rooms`(`code`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `seat_credential` ON `pilots` (`room`,`ticket`);--> statement-breakpoint
CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`phase` text DEFAULT 'lobby' NOT NULL,
	`heat` integer DEFAULT 0 NOT NULL,
	`seed` integer NOT NULL,
	`course` integer NOT NULL,
	`weather` integer NOT NULL,
	`deadline` integer DEFAULT 0 NOT NULL,
	`expires` integer NOT NULL,
	`scores` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expires_at` ON `rooms` (`expires`);