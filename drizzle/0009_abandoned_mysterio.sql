CREATE TABLE `agent_audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`request_id` text NOT NULL,
	`actor_user_id` text,
	`event_type` text NOT NULL,
	`tool_name` text,
	`outcome` text NOT NULL,
	`duration_ms` integer,
	`metadata` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `agent_audit_request_idx` ON `agent_audit_events` (`request_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `agent_audit_actor_idx` ON `agent_audit_events` (`actor_user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `reorder_reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`order_item_id` text NOT NULL,
	`user_id` text NOT NULL,
	`remind_at` integer NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`order_item_id`) REFERENCES `order_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reorder_reminders_item_user_unique` ON `reorder_reminders` (`order_item_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `reorder_reminders_due_idx` ON `reorder_reminders` (`status`,`remind_at`);--> statement-breakpoint
CREATE TABLE `shipment_events` (
	`id` text PRIMARY KEY NOT NULL,
	`shipment_id` text NOT NULL,
	`status` text NOT NULL,
	`description` text NOT NULL,
	`source` text NOT NULL,
	`occurred_at` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`shipment_id`) REFERENCES `shipments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `shipment_events_shipment_time_idx` ON `shipment_events` (`shipment_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `shipments` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`carrier` text DEFAULT 'demo' NOT NULL,
	`tracking_number` text,
	`provider_order_id` text,
	`provider_shipment_id` text,
	`awb_code` text,
	`status` text DEFAULT 'pending' NOT NULL,
	`estimated_delivery_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_order_unique` ON `shipments` (`order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_tracking_unique` ON `shipments` (`tracking_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_provider_order_unique` ON `shipments` (`provider_order_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_provider_shipment_unique` ON `shipments` (`provider_shipment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `shipments_awb_unique` ON `shipments` (`awb_code`);--> statement-breakpoint
CREATE INDEX `shipments_status_idx` ON `shipments` (`status`);--> statement-breakpoint
CREATE TABLE `support_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`user_id` text NOT NULL,
	`request_type` text NOT NULL,
	`status` text DEFAULT 'pending_review' NOT NULL,
	`reason` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `support_requests_order_type_unique` ON `support_requests` (`order_id`,`request_type`);--> statement-breakpoint
CREATE INDEX `support_requests_user_created_idx` ON `support_requests` (`user_id`,`created_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`public_token_hash` text NOT NULL,
	`session_id` text,
	`user_id` text,
	`order_number` text NOT NULL,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`guest_name` text NOT NULL,
	`guest_email` text NOT NULL,
	`guest_phone` text NOT NULL,
	`address_line_1` text NOT NULL,
	`address_line_2` text DEFAULT '' NOT NULL,
	`city` text NOT NULL,
	`state` text NOT NULL,
	`postal_code` text NOT NULL,
	`subtotal` integer NOT NULL,
	`delivery` integer DEFAULT 0 NOT NULL,
	`coupon_code` text,
	`discount` integer DEFAULT 0 NOT NULL,
	`total` integer NOT NULL,
	`payment_provider` text DEFAULT 'demo' NOT NULL,
	`payment_status` text DEFAULT 'pending' NOT NULL,
	`payment_reference` text,
	`razorpay_order_id` text,
	`razorpay_payment_id` text,
	`razorpay_signature` text,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	FOREIGN KEY (`session_id`) REFERENCES `anonymous_sessions`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "orders_totals_nonnegative" CHECK("__new_orders"."subtotal" >= 0 AND "__new_orders"."delivery" >= 0 AND "__new_orders"."discount" >= 0 AND "__new_orders"."total" >= 0)
);
--> statement-breakpoint
INSERT INTO `__new_orders`("id", "public_token_hash", "session_id", "user_id", "order_number", "status", "guest_name", "guest_email", "guest_phone", "address_line_1", "address_line_2", "city", "state", "postal_code", "subtotal", "delivery", "coupon_code", "discount", "total", "payment_provider", "payment_status", "payment_reference", "razorpay_order_id", "razorpay_payment_id", "razorpay_signature", "created_at", "updated_at") SELECT "id", "public_token_hash", "session_id", "user_id", "order_number", "status", "guest_name", "guest_email", "guest_phone", "address_line_1", "address_line_2", "city", "state", "postal_code", "subtotal", "delivery", "coupon_code", "discount", "total", "payment_provider", "payment_status", "payment_reference", "razorpay_order_id", "razorpay_payment_id", "razorpay_signature", "created_at", "updated_at" FROM `orders`;--> statement-breakpoint
DROP TABLE `orders`;--> statement-breakpoint
ALTER TABLE `__new_orders` RENAME TO `orders`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_public_token_unique` ON `orders` (`public_token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_number_unique` ON `orders` (`order_number`);--> statement-breakpoint
CREATE UNIQUE INDEX `orders_razorpay_payment_unique` ON `orders` (`razorpay_payment_id`);--> statement-breakpoint
CREATE INDEX `orders_session_idx` ON `orders` (`session_id`);--> statement-breakpoint
CREATE INDEX `orders_user_idx` ON `orders` (`user_id`);--> statement-breakpoint
ALTER TABLE `products` ADD `specifications` text DEFAULT '{}' NOT NULL;