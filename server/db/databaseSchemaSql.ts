// Bundled migrations 0000-0007. Blocks 0006 and 0007 exactly match drizzle/0006_editorial_decisions.sql
// and drizzle/0007_entry_etymology.sql.
export const databaseSchemaSql = String.raw`DO $ensure$
BEGIN
    PERFORM pg_advisory_xact_lock(624719, 7);
    IF to_regprocedure('public.glossary_review_schema_v7()') IS NOT NULL THEN RETURN; END IF;
    IF to_regprocedure('public.glossary_review_schema_v6()') IS NULL THEN
    IF to_regclass('public.user') IS NULL THEN
CREATE TABLE "account" (
    "id" text PRIMARY KEY NOT NULL,
    "account_id" text NOT NULL,
    "provider_id" text NOT NULL,
    "user_id" text NOT NULL,
    "access_token" text,
    "refresh_token" text,
    "id_token" text,
    "access_token_expires_at" timestamp,
    "refresh_token_expires_at" timestamp,
    "scope" text,
    "password" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp NOT NULL
);


CREATE TABLE "session" (
    "id" text PRIMARY KEY NOT NULL,
    "expires_at" timestamp NOT NULL,
    "token" text NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp NOT NULL,
    "ip_address" text,
    "user_agent" text,
    "user_id" text NOT NULL,
    CONSTRAINT "session_token_unique" UNIQUE("token")
);


CREATE TABLE "user" (
    "id" text PRIMARY KEY NOT NULL,
    "name" text NOT NULL,
    "email" text NOT NULL,
    "email_verified" boolean DEFAULT false NOT NULL,
    "image" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "user_email_unique" UNIQUE("email")
);


CREATE TABLE "verification" (
    "id" text PRIMARY KEY NOT NULL,
    "identifier" text NOT NULL,
    "value" text NOT NULL,
    "expires_at" timestamp NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);


ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
    IF NOT EXISTS (SELECT FROM pg_type WHERE typname = 'user_role') THEN
CREATE TYPE "public"."user_role" AS ENUM('admin', 'user', 'pending', 'blocked');

ALTER TABLE "user" ADD COLUMN "role" "user_role" DEFAULT 'pending' NOT NULL;

UPDATE "user" SET "role" = 'admin' WHERE "email" = '7149553@gmail.com';
    END IF;
    IF to_regclass('public.user_activity_log') IS NULL THEN
CREATE TYPE "public"."activity_event_type" AS ENUM('search_fulltext', 'search_roots', 'view_stats', 'view_verb');

CREATE TABLE "user_activity_log" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL,
    "session_activity_id" text,
    "event_type" "activity_event_type" NOT NULL,
    "path" text,
    "query" text,
    "filters" jsonb,
    "result_count" integer,
    "metadata" jsonb,
    "status_code" integer DEFAULT 200 NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
);


CREATE TABLE "user_session_activity" (
    "id" text PRIMARY KEY NOT NULL,
    "session_id" text NOT NULL,
    "user_id" text NOT NULL,
    "ip_address" text,
    "user_agent" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "last_activity_at" timestamp DEFAULT now() NOT NULL,
    "total_requests" integer DEFAULT 0 NOT NULL,
    "search_requests" integer DEFAULT 0 NOT NULL,
    "stats_requests" integer DEFAULT 0 NOT NULL,
    "last_search_query" text,
    "last_filters" jsonb,
    CONSTRAINT "user_session_activity_session_id_unique" UNIQUE("session_id")
);


ALTER TABLE "user_activity_log" ADD CONSTRAINT "user_activity_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "user_activity_log" ADD CONSTRAINT "user_activity_log_session_activity_id_user_session_activity_id_fk" FOREIGN KEY ("session_activity_id") REFERENCES "public"."user_session_activity"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "user_session_activity" ADD CONSTRAINT "user_session_activity_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE no action;

ALTER TABLE "user_session_activity" ADD CONSTRAINT "user_session_activity_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
    END IF;
    IF NOT EXISTS (SELECT FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_activity_log' AND column_name = 'host') THEN
ALTER TABLE "user_activity_log" ADD COLUMN "host" text;
    END IF;
    IF to_regclass('public.verbs') IS NULL THEN
CREATE TABLE "verbs" (
    "root" text PRIMARY KEY NOT NULL,
    "etymology" jsonb,
    "cross_reference" text,
    "stems" jsonb NOT NULL,
    "idioms" jsonb,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

    END IF;
    IF to_regclass('public.proposal_review') IS NULL THEN
-- Additive migration. The retired verbs table is intentionally left untouched.
CREATE TYPE "public"."proposal_verdict" AS ENUM('accept', 'reject', 'discuss');

CREATE TABLE "proposal_review" (
    "id" text PRIMARY KEY NOT NULL,
    "proposal_id" text NOT NULL,
    "entry_id" text NOT NULL,
    "user_id" text NOT NULL,
    "verdict" "proposal_verdict" NOT NULL,
    "comment" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE "proposal_review" ADD CONSTRAINT "proposal_review_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;

CREATE INDEX "proposal_review_proposal_created_idx" ON "proposal_review" USING btree ("proposal_id","created_at");

CREATE INDEX "proposal_review_entry_idx" ON "proposal_review" USING btree ("entry_id");

    END IF;
-- Drizzle-generated DDL plus legacy review conversion and atomic review functions.
-- Guard the whole migration so a later CLI migration is safe after runtime ensure.
DO $migration$
BEGIN
    PERFORM pg_advisory_xact_lock(624719, 6);
    IF to_regprocedure('public.glossary_review_schema_v6()') IS NOT NULL THEN RETURN; END IF;
CREATE TABLE "proposal_decision" (
    "proposal_id" text PRIMARY KEY NOT NULL,
    "id" text NOT NULL,
    "entry_id" text NOT NULL,
    "user_id" text,
    "user_name" text NOT NULL,
    "verdict" "proposal_verdict" NOT NULL,
    "edited" jsonb,
    "comment" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "proposal_decision_id_unique" UNIQUE("id"),
    CONSTRAINT "proposal_decision_comment_check" CHECK ("proposal_decision"."comment" IS NULL OR length("proposal_decision"."comment") <= 5000),
    CONSTRAINT "proposal_decision_edit_check" CHECK ("proposal_decision"."edited" IS NULL OR ("proposal_decision"."verdict" = 'accept' AND jsonb_typeof("proposal_decision"."edited") = 'object' AND "proposal_decision"."edited" ? 'text' AND jsonb_typeof("proposal_decision"."edited"->'text') = 'string' AND length(btrim("proposal_decision"."edited"->>'text')) BETWEEN 1 AND 20000 AND octet_length("proposal_decision"."edited"::text) <= 200000))
);


CREATE TABLE "proposal_review_event" (
    "id" text PRIMARY KEY NOT NULL,
    "proposal_id" text NOT NULL,
    "entry_id" text NOT NULL,
    "user_id" text,
    "user_name" text NOT NULL,
    "verdict" "proposal_verdict",
    "edited" jsonb,
    "comment" text,
    "previous_review_id" text,
    "undone_review_id" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "proposal_review_event_action_check" CHECK (("proposal_review_event"."verdict" IS NOT NULL AND "proposal_review_event"."undone_review_id" IS NULL) OR ("proposal_review_event"."verdict" IS NULL AND "proposal_review_event"."undone_review_id" IS NOT NULL AND "proposal_review_event"."edited" IS NULL)),
    CONSTRAINT "proposal_review_event_comment_check" CHECK ("proposal_review_event"."comment" IS NULL OR length("proposal_review_event"."comment") <= 5000),
    CONSTRAINT "proposal_review_event_edit_check" CHECK ("proposal_review_event"."edited" IS NULL OR ("proposal_review_event"."verdict" = 'accept' AND jsonb_typeof("proposal_review_event"."edited") = 'object' AND "proposal_review_event"."edited" ? 'text' AND jsonb_typeof("proposal_review_event"."edited"->'text') = 'string' AND length(btrim("proposal_review_event"."edited"->>'text')) BETWEEN 1 AND 20000 AND octet_length("proposal_review_event"."edited"::text) <= 200000))
);


INSERT INTO "proposal_review_event"
    (id, proposal_id, entry_id, user_id, user_name, verdict, comment, created_at, previous_review_id)
SELECT r.id, r.proposal_id, r.entry_id, r.user_id, u.name, r.verdict, r.comment, r.created_at,
    lag(r.id) OVER (PARTITION BY r.proposal_id ORDER BY r.created_at, r.id)
FROM "proposal_review" r JOIN "user" u ON u.id = r.user_id;


INSERT INTO "proposal_decision" (id, proposal_id, entry_id, user_id, user_name, verdict, comment, created_at)
SELECT DISTINCT ON (proposal_id) id, proposal_id, entry_id, user_id, user_name, verdict, comment, created_at
FROM "proposal_review_event" ORDER BY proposal_id, created_at DESC, id DESC;


DROP TABLE "proposal_review";

ALTER TABLE "account" ALTER COLUMN "access_token_expires_at" SET DATA TYPE timestamp with time zone USING "access_token_expires_at" AT TIME ZONE 'UTC';

ALTER TABLE "account" ALTER COLUMN "refresh_token_expires_at" SET DATA TYPE timestamp with time zone USING "refresh_token_expires_at" AT TIME ZONE 'UTC';

ALTER TABLE "account" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "account" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "account" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "session" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';

ALTER TABLE "session" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "session" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "session" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "user" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "user" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "user" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "user" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "user_activity_log" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "user_activity_log" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "user_session_activity" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "user_session_activity" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "user_session_activity" ALTER COLUMN "last_activity_at" SET DATA TYPE timestamp with time zone USING "last_activity_at" AT TIME ZONE 'UTC';

ALTER TABLE "user_session_activity" ALTER COLUMN "last_activity_at" SET DEFAULT now();

ALTER TABLE "verification" ALTER COLUMN "expires_at" SET DATA TYPE timestamp with time zone USING "expires_at" AT TIME ZONE 'UTC';

ALTER TABLE "verification" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "verification" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "verification" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "verification" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "verbs" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';

ALTER TABLE "verbs" ALTER COLUMN "created_at" SET DEFAULT now();

ALTER TABLE "verbs" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "verbs" ALTER COLUMN "updated_at" SET DEFAULT now();

ALTER TABLE "proposal_decision" ADD CONSTRAINT "proposal_decision_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;

ALTER TABLE "proposal_review_event" ADD CONSTRAINT "proposal_review_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;

CREATE INDEX "proposal_decision_user_idx" ON "proposal_decision" USING btree ("user_id");

CREATE INDEX "proposal_review_event_proposal_created_idx" ON "proposal_review_event" USING btree ("proposal_id","created_at","id");

CREATE INDEX "proposal_review_event_user_idx" ON "proposal_review_event" USING btree ("user_id");

CREATE INDEX "account_user_idx" ON "account" USING btree ("user_id");

CREATE INDEX "account_provider_idx" ON "account" USING btree ("provider_id","account_id");

CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");

CREATE INDEX "activity_recent_idx" ON "user_activity_log" USING btree ("created_at");

CREATE INDEX "activity_user_recent_idx" ON "user_activity_log" USING btree ("user_id","created_at");

CREATE INDEX "activity_session_recent_idx" ON "user_activity_log" USING btree ("session_activity_id","created_at");

CREATE INDEX "activity_type_recent_idx" ON "user_activity_log" USING btree ("event_type","created_at");

CREATE INDEX "activity_host_recent_idx" ON "user_activity_log" USING btree ("host","created_at");

CREATE INDEX "session_activity_recent_idx" ON "user_session_activity" USING btree ("last_activity_at","created_at");

CREATE INDEX "session_activity_user_recent_idx" ON "user_session_activity" USING btree ("user_id","last_activity_at");

CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");

ALTER TABLE "user_activity_log" ADD CONSTRAINT "activity_status_check" CHECK ("user_activity_log"."status_code" BETWEEN 100 AND 599);

ALTER TABLE "user_activity_log" ADD CONSTRAINT "activity_result_count_check" CHECK ("user_activity_log"."result_count" IS NULL OR "user_activity_log"."result_count" >= 0);

ALTER TABLE "user_session_activity" ADD CONSTRAINT "session_activity_counters_check" CHECK ("user_session_activity"."total_requests" >= 0 AND "user_session_activity"."search_requests" >= 0 AND "user_session_activity"."stats_requests" >= 0);


-- Serialize each proposal independently. Each function is one Neon HTTP statement and transaction.
CREATE OR REPLACE FUNCTION public.save_proposal_decision(
    p_id text, p_proposal text, p_entry text, p_user text, p_name text,
    p_verdict public.proposal_verdict, p_comment text, p_edited jsonb
) RETURNS SETOF public.proposal_decision LANGUAGE plpgsql SET search_path = public AS $save$
DECLARE prior_id text; saved public.proposal_decision;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_proposal, 624719));
    SELECT id INTO prior_id FROM public.proposal_decision WHERE proposal_id = p_proposal;
    INSERT INTO public.proposal_review_event
        (id, proposal_id, entry_id, user_id, user_name, verdict, comment, edited, previous_review_id)
    VALUES (p_id, p_proposal, p_entry, p_user, p_name, p_verdict, p_comment, p_edited, prior_id);
    INSERT INTO public.proposal_decision
        (id, proposal_id, entry_id, user_id, user_name, verdict, comment, edited)
    VALUES (p_id, p_proposal, p_entry, p_user, p_name, p_verdict, p_comment, p_edited)
    ON CONFLICT (proposal_id) DO UPDATE SET
        id = EXCLUDED.id, entry_id = EXCLUDED.entry_id, user_id = EXCLUDED.user_id,
        user_name = EXCLUDED.user_name, verdict = EXCLUDED.verdict, comment = EXCLUDED.comment,
        edited = EXCLUDED.edited, created_at = EXCLUDED.created_at
    RETURNING * INTO saved;
    RETURN NEXT saved;
END $save$;


CREATE OR REPLACE FUNCTION public.undo_proposal_decision(
    p_event text, p_review text, p_proposal text, p_user text
) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $undo$
DECLARE active public.proposal_decision; prior_id text;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_proposal, 624719));
    SELECT * INTO active FROM public.proposal_decision WHERE proposal_id = p_proposal;
    IF active.id IS DISTINCT FROM p_review OR active.user_id IS DISTINCT FROM p_user THEN
        RETURN false;
    END IF;
    SELECT previous_review_id INTO prior_id FROM public.proposal_review_event WHERE id = active.id;
    INSERT INTO public.proposal_review_event
        (id, proposal_id, entry_id, user_id, user_name, undone_review_id, previous_review_id)
    VALUES (p_event, p_proposal, active.entry_id, p_user, active.user_name, p_review, prior_id);
    DELETE FROM public.proposal_decision WHERE proposal_id = p_proposal;
    IF prior_id IS NOT NULL THEN
        INSERT INTO public.proposal_decision
            (id, proposal_id, entry_id, user_id, user_name, verdict, comment, edited, created_at)
        SELECT id, proposal_id, entry_id, user_id, user_name, verdict, comment, edited, created_at
        FROM public.proposal_review_event WHERE id = prior_id;
    END IF;
    RETURN true;
END $undo$;


-- Created last, in the same migration transaction. The runtime ensure checks this version marker.
CREATE OR REPLACE FUNCTION public.glossary_review_schema_v6() RETURNS integer
LANGUAGE sql IMMUTABLE AS $version$ SELECT 6 $version$;

END $migration$;
    END IF;

-- Drizzle-generated DDL plus atomic editorial etymology functions.
-- Guard the whole migration so a later CLI migration is safe after runtime ensure.
DO $migration$
BEGIN
    PERFORM pg_advisory_xact_lock(624719, 7);
    IF to_regprocedure('public.glossary_review_schema_v7()') IS NOT NULL THEN RETURN; END IF;

CREATE TABLE "entry_etymology" (
    "entry_id" text PRIMARY KEY NOT NULL,
    "id" text NOT NULL,
    "user_id" text,
    "user_name" text NOT NULL,
    "text" text NOT NULL,
    "comment" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "entry_etymology_id_unique" UNIQUE("id"),
    CONSTRAINT "entry_etymology_entry_check" CHECK (length(btrim("entry_etymology"."entry_id")) BETWEEN 1 AND 200),
    CONSTRAINT "entry_etymology_text_check" CHECK (length(btrim("entry_etymology"."text")) BETWEEN 1 AND 10000),
    CONSTRAINT "entry_etymology_comment_check" CHECK ("entry_etymology"."comment" IS NULL OR length("entry_etymology"."comment") <= 5000)
);

CREATE TABLE "entry_etymology_event" (
    "id" text PRIMARY KEY NOT NULL,
    "entry_id" text NOT NULL,
    "user_id" text,
    "user_name" text NOT NULL,
    "text" text,
    "comment" text,
    "previous_etymology_id" text,
    "undone_etymology_id" text,
    "cleared_etymology_id" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "entry_etymology_event_action_check" CHECK (("entry_etymology_event"."text" IS NOT NULL AND length(btrim("entry_etymology_event"."text")) BETWEEN 1 AND 10000 AND "entry_etymology_event"."undone_etymology_id" IS NULL AND "entry_etymology_event"."cleared_etymology_id" IS NULL) OR ("entry_etymology_event"."text" IS NULL AND "entry_etymology_event"."comment" IS NULL AND "entry_etymology_event"."undone_etymology_id" IS NOT NULL AND "entry_etymology_event"."cleared_etymology_id" IS NULL) OR ("entry_etymology_event"."text" IS NULL AND "entry_etymology_event"."undone_etymology_id" IS NULL AND "entry_etymology_event"."cleared_etymology_id" IS NOT NULL)),
    CONSTRAINT "entry_etymology_event_comment_check" CHECK ("entry_etymology_event"."comment" IS NULL OR length("entry_etymology_event"."comment") <= 5000)
);

ALTER TABLE "entry_etymology" ADD CONSTRAINT "entry_etymology_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "entry_etymology_event" ADD CONSTRAINT "entry_etymology_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;

CREATE INDEX "entry_etymology_user_idx" ON "entry_etymology" USING btree ("user_id");
CREATE INDEX "entry_etymology_event_entry_created_idx" ON "entry_etymology_event" USING btree ("entry_id","created_at","id");
CREATE INDEX "entry_etymology_event_user_idx" ON "entry_etymology_event" USING btree ("user_id");

-- Serialize each entry independently. Each function is one Neon HTTP statement and transaction.
CREATE OR REPLACE FUNCTION public.save_entry_etymology(
    p_id text, p_entry text, p_user text, p_name text,
    p_text text, p_comment text, p_expected_id text, p_force boolean
) RETURNS SETOF public.entry_etymology LANGUAGE plpgsql SET search_path = public AS $save$
DECLARE prior_id text; saved public.entry_etymology;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_entry, 624720));
    SELECT id INTO prior_id FROM public.entry_etymology WHERE entry_id = p_entry;
    IF NOT p_force AND prior_id IS DISTINCT FROM p_expected_id THEN
        RETURN;
    END IF;
    INSERT INTO public.entry_etymology_event
        (id, entry_id, user_id, user_name, text, comment, previous_etymology_id)
    VALUES (p_id, p_entry, p_user, p_name, p_text, p_comment, prior_id);
    INSERT INTO public.entry_etymology
        (id, entry_id, user_id, user_name, text, comment)
    VALUES (p_id, p_entry, p_user, p_name, p_text, p_comment)
    ON CONFLICT (entry_id) DO UPDATE SET
        id = EXCLUDED.id, user_id = EXCLUDED.user_id, user_name = EXCLUDED.user_name,
        text = EXCLUDED.text, comment = EXCLUDED.comment, created_at = EXCLUDED.created_at
    RETURNING * INTO saved;
    RETURN NEXT saved;
END $save$;

CREATE OR REPLACE FUNCTION public.undo_entry_etymology(
    p_event text, p_etymology_id text, p_entry text, p_user text
) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $undo$
DECLARE active public.entry_etymology; prior_id text;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_entry, 624720));
    SELECT * INTO active FROM public.entry_etymology WHERE entry_id = p_entry;
    IF active.id IS DISTINCT FROM p_etymology_id OR active.user_id IS DISTINCT FROM p_user THEN
        RETURN false;
    END IF;
    SELECT previous_etymology_id INTO prior_id FROM public.entry_etymology_event WHERE id = active.id;
    INSERT INTO public.entry_etymology_event
        (id, entry_id, user_id, user_name, undone_etymology_id, previous_etymology_id)
    VALUES (p_event, p_entry, p_user, active.user_name, p_etymology_id, prior_id);
    DELETE FROM public.entry_etymology WHERE entry_id = p_entry;
    IF prior_id IS NOT NULL THEN
        INSERT INTO public.entry_etymology
            (id, entry_id, user_id, user_name, text, comment, created_at)
        SELECT id, entry_id, user_id, user_name, text, comment, created_at
        FROM public.entry_etymology_event
        WHERE id = prior_id AND text IS NOT NULL;
    END IF;
    RETURN true;
END $undo$;

CREATE OR REPLACE FUNCTION public.clear_entry_etymology(
    p_event text, p_expected_id text, p_entry text, p_user text, p_name text, p_comment text
) RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $clear$
DECLARE active public.entry_etymology;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended(p_entry, 624720));
    SELECT * INTO active FROM public.entry_etymology WHERE entry_id = p_entry;
    IF active.id IS NULL OR active.id IS DISTINCT FROM p_expected_id THEN
        RETURN false;
    END IF;
    INSERT INTO public.entry_etymology_event
        (id, entry_id, user_id, user_name, comment, previous_etymology_id, cleared_etymology_id)
    VALUES (p_event, p_entry, p_user, p_name, p_comment, active.id, active.id);
    DELETE FROM public.entry_etymology WHERE entry_id = p_entry;
    RETURN true;
END $clear$;

-- Created last, in the same migration transaction. The runtime ensure checks this version marker.
CREATE OR REPLACE FUNCTION public.glossary_review_schema_v7() RETURNS integer
LANGUAGE sql IMMUTABLE AS $version$ SELECT 7 $version$;

END $migration$;

END $ensure$;
`
