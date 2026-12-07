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
