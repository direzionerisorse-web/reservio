


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."create_default_restaurant_settings"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  insert into public.restaurant_settings (
    restaurant_id,
    opening_time, closing_time, closed_days, global_capacity, enable_time_slots,
    lunch_start_time, lunch_end_time, evening_start_time, evening_end_time
  )
  values (
    new.id,
    '18:30'::time, '22:00'::time, '{}'::text[], 240, true,
    null::time, null::time, null::time, null::time
  )
  on conflict (restaurant_id) do nothing;

  return new;
end $$;


ALTER FUNCTION "public"."create_default_restaurant_settings"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."restaurants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "owner_email" "text",
    "default_language" "text" DEFAULT 'it'::"text",
    "timezone" "text" DEFAULT 'Europe/Rome'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "public_enabled" boolean DEFAULT false NOT NULL,
    "capacity_per_slot" integer DEFAULT 200 NOT NULL,
    "slot_step_minutes" integer DEFAULT 15 NOT NULL,
    "phone" "text",
    "email" "text",
    "address" "text",
    "city" "text",
    "country" "text" DEFAULT 'IT'::"text",
    "logo_url" "text",
    "cover_url" "text",
    "operating_hours" "jsonb",
    "closed_weekdays" integer[] DEFAULT '{}'::integer[] NOT NULL,
    "closures" "jsonb" DEFAULT '[]'::"jsonb",
    "public_place_type" "text",
    "public_display_name" "text",
    "public_tagline" "text",
    "telegram_user_id" "text",
    "telegram_notifications_enabled" boolean DEFAULT true,
    "notification_methods" "jsonb" DEFAULT '["telegram"]'::"jsonb"
);


ALTER TABLE "public"."restaurants" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text" DEFAULT 'it'::"text", "p_timezone" "text" DEFAULT 'Europe/Rome'::"text") RETURNS "public"."restaurants"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  r public.restaurants;
begin
  insert into public.restaurants(name, slug, default_language, timezone)
  values (p_name, p_slug, p_default_language, p_timezone)
  returning * into r;

  insert into public.restaurant_members(restaurant_id, auth_user_id, role)
  values (r.id, auth.uid(), 'owner');

  return r;
end;
$$;


ALTER FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text", "p_timezone" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."current_restaurant_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE
    AS $$
  SELECT (
    current_setting('request.jwt.claims', true)::json
    ->> 'restaurant_id'
  )::uuid
$$;


ALTER FUNCTION "public"."current_restaurant_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."customer_belongs_to_restaurant"("customer_id" "uuid", "rid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
  select exists (
    select 1
    from public.customers c
    where c.id = customer_id
      and c.restaurant_id = rid
  );
$$;


ALTER FUNCTION "public"."customer_belongs_to_restaurant"("customer_id" "uuid", "rid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_restaurant_role"("rid" "uuid", "roles" "text"[]) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = rid
      and rm.user_id = auth.uid()
      and rm.role = any(roles)
  );
$$;


ALTER FUNCTION "public"."has_restaurant_role"("rid" "uuid", "roles" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid" DEFAULT "auth"."uid"()) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (rm.user_id = p_uid or rm.auth_user_id = p_uid)
      and rm.role in ('owner','admin')
  );
$$;


ALTER FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_restaurant_admin_v2"("rid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.restaurant_members m
    where m.restaurant_id = rid
      and (m.user_id = auth.uid() or m.auth_user_id = auth.uid())
      and m.role in ('owner','admin')
  );
$$;


ALTER FUNCTION "public"."is_restaurant_admin_v2"("rid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_restaurant_member"("rid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = rid
      and (
        rm.auth_user_id = auth.uid()
        or rm.user_id = auth.uid()
      )
  );
$$;


ALTER FUNCTION "public"."is_restaurant_member"("rid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_restaurant_member_v2"("rid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.restaurant_members m
    where m.restaurant_id = rid
      and (m.user_id = auth.uid() or m.auth_user_id = auth.uid())
  );
$$;


ALTER FUNCTION "public"."is_restaurant_member_v2"("rid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."match_ai_docs"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) RETURNS TABLE("id" bigint, "title" "text", "content" "text", "similarity" double precision)
    LANGUAGE "sql" STABLE
    AS $$
  select
    d.id,
    d.title,
    d.content,
    1 - (e.embedding <=> query_embedding) as similarity
  from ai_embeddings e
  join ai_docs d on d.id = e.doc_id
  where (1 - (e.embedding <=> query_embedding)) > match_threshold
  order by similarity desc
  limit match_count;
$$;


ALTER FUNCTION "public"."match_ai_docs"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid" DEFAULT NULL::"uuid") RETURNS TABLE("id" "uuid", "restaurant_id" "uuid", "shift_id" "uuid", "kind" "text", "lang" "text", "audio_object_path" "text", "status" "text", "target_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  return query
  with next_job as (
    select j.id
    from public.ops_audio_jobs j
    where j.status = 'pending'
      and (p_restaurant_id is null or j.restaurant_id = p_restaurant_id)
    order by j.created_at asc
    for update skip locked
    limit 1
  ),
  claimed as (
    update public.ops_audio_jobs j
    set status    = 'processing',
        locked_at  = now(),
        started_at = coalesce(j.started_at, now()),
        attempts  = coalesce(j.attempts, 0) + 1,
        updated_at = now()
    from next_job
    where j.id = next_job.id
    returning
      j.id,
      j.restaurant_id,
      j.shift_id,
      j.kind::text,
      j.lang::text,
      j.audio_object_path,
      j.status::text,
      j.target_id
  )
  select * from claimed;
end;
$$;


ALTER FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid" DEFAULT NULL::"uuid") RETURNS TABLE("id" "uuid", "restaurant_id" "uuid", "source_type" "text", "source_ref" "uuid", "status" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
begin
  return query
  with c as (
    select j.id
    from public.ops_memory_jobs j
    where j.status = 'queued'
      and (p_restaurant_id is null or j.restaurant_id = p_restaurant_id)
    order by j.created_at asc
    for update skip locked
    limit 1
  )
  update public.ops_memory_jobs j
  set
    status = 'processing',
    locked_at = now(),
    started_at = coalesce(j.started_at, now()),
    attempts = coalesce(j.attempts, 0) + 1,
    updated_at = now()
  from c
  where j.id = c.id
  returning j.id, j.restaurant_id, j.source_type, j.source_ref, j.status;
end;
$$;


ALTER FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text" DEFAULT 'manual'::"text", "p_source_ref" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
declare
  v_id uuid;
  v_source_ref uuid;
begin
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'not a member of restaurant %', p_restaurant_id using errcode='42501';
  end if;

  v_source_ref := null;

  if p_source_ref is not null and btrim(p_source_ref) <> '' then
    begin
      v_source_ref := p_source_ref::uuid;
    exception when others then
      v_source_ref := null;
    end;
  end if;

  insert into public.ops_memory_jobs (
    restaurant_id, source_type, source_ref, status, created_at, updated_at
  )
  values (
    p_restaurant_id,
    coalesce(nullif(btrim(p_source_type), ''), 'manual'),
    v_source_ref,
    'queued',
    now(),
    now()
  )
  returning id into v_id;

  return v_id;
end;
$$;


ALTER FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text", "p_source_ref" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$
begin
  if p_status not in ('done','error') then
    raise exception 'invalid status %', p_status using errcode='22000';
  end if;

  update public.ops_memory_jobs
  set
    status = p_status,
    finished_at = now(),
    error_message = case when p_status='error' then p_error else null end,
    updated_at = now()
  where id = p_job_id;
end;
$$;


ALTER FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_memory_items_hardening"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  -- category
  if new.category is null or btrim(new.category) = '' then
    new.category := coalesce(nullif(btrim(new.kind), ''), 'note');
  end if;

  -- title (summary -> details -> placeholder)
  -- NOTE: in alcuni ambienti summary/details possono essere jsonb -> btrim(jsonb) esplode.
  -- Usiamo ::text e togliamo virgolette JSON ai bordi.
  if new.title is null or btrim(new.title) = '' then
    new.title := coalesce(
      nullif(btrim(trim(both '"' from (new.summary::text))), ''),
      nullif(btrim(trim(both '"' from (new.details::text))), ''),
      'Untitled'
    );
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."ops_memory_items_hardening"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_requeue_stuck_audio_jobs"("p_minutes" integer DEFAULT 10) RETURNS integer
    LANGUAGE "plpgsql"
    AS $$
declare
  n int;
begin
  update public.ops_audio_jobs
  set status='pending',
      error_message=null
  where status='processing'
    and created_at < now() - (p_minutes || ' minutes')::interval;

  get diagnostics n = row_count;
  return n;
end;
$$;


ALTER FUNCTION "public"."ops_requeue_stuck_audio_jobs"("p_minutes" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ops_requeue_stuck_memory_jobs"("p_stuck_minutes" integer DEFAULT 20, "p_max" integer DEFAULT 50) RETURNS TABLE("id" "uuid", "restaurant_id" "uuid", "status" "text", "attempts" integer, "locked_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  return query
  with stuck as (
    select j.id
    from public.ops_memory_jobs j
    where j.status = 'processing'
      and j.locked_at is not null
      and j.locked_at < now() - make_interval(mins => p_stuck_minutes)
    order by j.locked_at asc
    limit p_max
    for update skip locked
  ),
  upd as (
    update public.ops_memory_jobs j
    set status = 'queued',
        locked_at = null,
        updated_at = now(),
        error_message = coalesce(j.error_message, '') || case when coalesce(j.error_message,'') = '' then '' else ' | ' end ||
                        'requeued_stuck:' || p_stuck_minutes::text || 'm'
    from stuck
    where j.id = stuck.id
    returning j.id, j.restaurant_id, j.status::text, j.attempts, j.locked_at
  )
  select * from upd;
end;
$$;


ALTER FUNCTION "public"."ops_requeue_stuck_memory_jobs"("p_stuck_minutes" integer, "p_max" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."reset_table_occupancy"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
begin
  update table_occupancy
  set
    status = 'available',
    check_in_time = null,
    estimated_check_out = null,
    actual_check_out = null,
    current_reservation_id = null,
    guests_count = 0,
    fully_seated = false,
    fully_seated_at = null;
end;
$$;


ALTER FUNCTION "public"."reset_table_occupancy"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if not exists (
    select 1
    from public.restaurant_members m
    where m.restaurant_id = p_restaurant_id
      and m.auth_user_id = auth.uid()
  ) then
    raise exception 'not a member of this restaurant';
  end if;

  insert into public.user_settings(auth_user_id, active_restaurant_id, updated_at)
  values (auth.uid(), p_restaurant_id, now())
  on conflict (auth_user_id)
  do update set active_restaurant_id = excluded.active_restaurant_id,
                updated_at = now();
end;
$$;


ALTER FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_current_restaurant"("restaurant_id_param" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  PERFORM set_config('app.current_restaurant_id', restaurant_id_param::text, false);
END;
$$;


ALTER FUNCTION "public"."set_current_restaurant"("restaurant_id_param" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_table_events_restaurant_id"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if new.restaurant_id is null then
    select o.restaurant_id into new.restaurant_id
    from public.table_occupancy o
    where o.id = new.table_id;
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."set_table_events_restaurant_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."storage_restaurant_id"("p_object_name" "text") RETURNS "uuid"
    LANGUAGE "sql" IMMUTABLE
    AS $$
  select public.try_uuid(split_part(p_object_name, '/', 1));
$$;


ALTER FUNCTION "public"."storage_restaurant_id"("p_object_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_reservation_from_occupancy"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
  v_res_id uuid;
begin
  v_res_id := coalesce(new.current_reservation_id, old.current_reservation_id);

  if v_res_id is null then
    return new;
  end if;

  update public.reservations r
  set
    check_in_at  = coalesce(r.check_in_at, new.check_in_time),
    check_out_at = coalesce(r.check_out_at, new.actual_check_out),
    table_number = coalesce(r.table_number, new.table_number),
    area_id      = coalesce(r.area_id, new.area_id),
    status       = case
      when new.actual_check_out is not null then 'completata'
      else r.status
    end,
    updated_at   = now()
  where r.id = v_res_id
    and r.restaurant_id = new.restaurant_id;

  return new;
end;
$$;


ALTER FUNCTION "public"."sync_reservation_from_occupancy"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_restaurant_members_user_ids"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if new.user_id is null and new.auth_user_id is not null then
    new.user_id := new.auth_user_id;
  end if;

  if new.auth_user_id is null and new.user_id is not null then
    new.auth_user_id := new.user_id;
  end if;

  return new;
end;
$$;


ALTER FUNCTION "public"."sync_restaurant_members_user_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."touch_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  new.updated_at = now();
  return new;
end;
$$;


ALTER FUNCTION "public"."touch_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."try_uuid"("p_text" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" IMMUTABLE
    AS $$
begin
  return p_text::uuid;
exception when others then
  return null;
end;
$$;


ALTER FUNCTION "public"."try_uuid"("p_text" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_telegram_bots_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_telegram_bots_updated_at"() OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."admin_notifications" (
    "id" bigint NOT NULL,
    "telegram_user_id" "text" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "metadata" "jsonb",
    "read" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."admin_notifications" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."admin_notifications_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."admin_notifications_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."admin_notifications_id_seq" OWNED BY "public"."admin_notifications"."id";



CREATE TABLE IF NOT EXISTS "public"."ai_action_drafts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "action_type" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."ai_action_drafts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_alerts_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "alert_type" "text" NOT NULL,
    "reservation_id" "uuid",
    "table_id" "uuid",
    "severity" "text",
    "message" "text",
    "action_taken" "text",
    "outcome" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."ai_alerts_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_docs" (
    "id" bigint NOT NULL,
    "title" "text",
    "section" "text",
    "content" "text" NOT NULL,
    "tags" "text"[],
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."ai_docs" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."ai_docs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."ai_docs_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."ai_docs_id_seq" OWNED BY "public"."ai_docs"."id";



CREATE TABLE IF NOT EXISTS "public"."ai_embeddings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "doc_id" bigint,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "embedding" "public"."vector"(3072),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."ai_embeddings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_retrain_state" (
    "id" bigint NOT NULL,
    "last_log_id" bigint DEFAULT 0,
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."ai_retrain_state" OWNER TO "postgres";


ALTER TABLE "public"."ai_retrain_state" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."ai_retrain_state_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."analytics_daily_summary" (
    "id" bigint NOT NULL,
    "date" "date" NOT NULL,
    "total_reservations" integer DEFAULT 0,
    "total_guests" integer DEFAULT 0,
    "total_adults" integer DEFAULT 0,
    "total_children" integer DEFAULT 0,
    "area_ristorante" integer DEFAULT 0,
    "area_fronte_bar" integer DEFAULT 0,
    "area_bimbi" integer DEFAULT 0,
    "area_piazzetta" integer DEFAULT 0,
    "area_chiosco" integer DEFAULT 0,
    "area_bouvette" integer DEFAULT 0,
    "peak_hour" "text",
    "peak_guests" integer DEFAULT 0,
    "avg_duration_minutes" integer DEFAULT 0,
    "rotation_index" numeric DEFAULT 0,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "areas" "jsonb",
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."analytics_daily_summary" OWNER TO "postgres";


ALTER TABLE "public"."analytics_daily_summary" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."analytics_daily_summary_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."analytics_predictions" (
    "id" bigint NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "prediction_date" "date" NOT NULL,
    "predicted_occupancy_by_hour" "jsonb",
    "predicted_pax_by_hour" "jsonb",
    "confidence_score" numeric(3,2),
    "anomaly_risk_score" numeric(3,2),
    "recommendations" "text"[],
    "critical_hours" integer[],
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."analytics_predictions" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."analytics_predictions_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."analytics_predictions_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."analytics_predictions_id_seq" OWNED BY "public"."analytics_predictions"."id";



CREATE TABLE IF NOT EXISTS "public"."analytics_snapshots" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "timestamp" timestamp with time zone DEFAULT "now"(),
    "hour_of_day" integer,
    "occupancy_percentage" numeric,
    "avg_table_occupied_minutes" numeric,
    "total_pax_in_house" integer,
    "turnover_count" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."analytics_snapshots" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cockpit_anomaly_alerts" (
    "id" bigint NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "alert_type" "text" NOT NULL,
    "severity" "text" NOT NULL,
    "table_id" "uuid",
    "reservation_id" "uuid",
    "detected_at" timestamp with time zone DEFAULT "now"(),
    "acknowledged_at" timestamp with time zone,
    "acknowledged_by" "uuid",
    "resolved_at" timestamp with time zone,
    "description" "text",
    "suggested_action" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."cockpit_anomaly_alerts" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."cockpit_anomaly_alerts_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."cockpit_anomaly_alerts_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."cockpit_anomaly_alerts_id_seq" OWNED BY "public"."cockpit_anomaly_alerts"."id";



CREATE TABLE IF NOT EXISTS "public"."cockpit_hourly_snapshots" (
    "id" bigint NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "snapshot_date" "date" NOT NULL,
    "snapshot_hour" integer NOT NULL,
    "occupancy_percent" integer,
    "in_house_pax" integer,
    "avg_time_occupied" integer,
    "tables_free" integer,
    "tables_occupied" integer,
    "tables_blocked" integer,
    "total_reservations" integer,
    "no_show_count" integer,
    "late_arrivals_count" integer,
    "service_queue_items" integer,
    "service_queue_critical" integer,
    "pos_open_tickets" integer,
    "pos_unpaid_amount" numeric,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."cockpit_hourly_snapshots" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."cockpit_hourly_snapshots_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."cockpit_hourly_snapshots_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."cockpit_hourly_snapshots_id_seq" OWNED BY "public"."cockpit_hourly_snapshots"."id";



CREATE TABLE IF NOT EXISTS "public"."cockpit_table_performance" (
    "id" bigint NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "table_id" "uuid" NOT NULL,
    "table_number" character varying(50),
    "area_name" character varying(255),
    "occupancy_count" integer,
    "total_time_occupied" integer,
    "avg_time_occupied" integer,
    "last_occupancy_duration" integer,
    "avg_orders_per_seating" integer,
    "avg_order_value" numeric,
    "turnover_count" integer,
    "is_slow" boolean DEFAULT false,
    "is_blocked" boolean DEFAULT false,
    "last_issue" "text",
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."cockpit_table_performance" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."cockpit_table_performance_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."cockpit_table_performance_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."cockpit_table_performance_id_seq" OWNED BY "public"."cockpit_table_performance"."id";



CREATE TABLE IF NOT EXISTS "public"."customers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" character varying(80) DEFAULT 'Cliente'::character varying NOT NULL,
    "surname" character varying(80) DEFAULT '—'::character varying NOT NULL,
    "birth_date" "date",
    "phone" "text" NOT NULL,
    "email" character varying(120) DEFAULT 'noemail+000000000000@example.com'::character varying,
    "gender" "text" DEFAULT 'unknown'::"text",
    "privacy_accepted" boolean DEFAULT false NOT NULL,
    "registered_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_login" timestamp with time zone,
    "loyalty_points" integer DEFAULT 0 NOT NULL,
    "notes" "text",
    "status" character varying(16) DEFAULT 'active'::character varying NOT NULL,
    "privacy_ip" character varying(64),
    "privacy_token" character varying(64),
    "privacy_timestamp" timestamp with time zone,
    "ref_code" character varying(32),
    "profile_img_url" "text",
    "auth_user_id" "uuid",
    "restaurant_id" "uuid",
    "full_name" "text",
    "first_name" "text",
    "last_name" "text" DEFAULT '—'::"text",
    "meta" "jsonb",
    "created_at" timestamp with time zone,
    "updated_at" timestamp with time zone,
    "marketing_consent" boolean DEFAULT false NOT NULL,
    "tags" "text"[],
    CONSTRAINT "customers_gender_check" CHECK ((("gender" IS NULL) OR ("lower"("gender") = ANY (ARRAY['m'::"text", 'f'::"text", 'u'::"text", 'male'::"text", 'female'::"text", 'other'::"text", 'unknown'::"text", 'unspecified'::"text", 'non_binary'::"text", 'prefer_not_to_say'::"text"]))))
);


ALTER TABLE "public"."customers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."day_schedules" (
    "id" bigint NOT NULL,
    "day_of_week" "text" NOT NULL,
    "is_closed" boolean DEFAULT false,
    "opening_time" time without time zone,
    "closing_time" time without time zone,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "public"."day_schedules" OWNER TO "postgres";


ALTER TABLE "public"."day_schedules" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."day_schedules_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."director_notifications_log" (
    "id" bigint NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "alert_type" "text" NOT NULL,
    "channels_used" "jsonb",
    "results" "jsonb",
    "timestamp" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."director_notifications_log" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."director_notifications_log_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."director_notifications_log_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."director_notifications_log_id_seq" OWNED BY "public"."director_notifications_log"."id";



CREATE TABLE IF NOT EXISTS "public"."email_campaign_recipients" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "campaign_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "customer_id" "uuid",
    "email" "text" NOT NULL,
    "status" "text" DEFAULT 'sent'::"text" NOT NULL,
    "error" "text",
    "sent_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "email_campaign_recipients_status_check" CHECK (("status" = ANY (ARRAY['sent'::"text", 'failed'::"text", 'skipped'::"text"])))
);


ALTER TABLE "public"."email_campaign_recipients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_campaigns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "created_by" "uuid",
    "subject" "text" NOT NULL,
    "message" "text" NOT NULL,
    "only_consented" boolean DEFAULT true NOT NULL,
    "tags" "text"[],
    "sent_count" integer DEFAULT 0 NOT NULL,
    "failed_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."email_campaigns" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."interaction_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_message" "text",
    "ai_response" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()),
    "user_feedback" "text",
    "context" "jsonb",
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."interaction_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."menu_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text",
    "prep_time_minutes" integer,
    "difficulty" "text",
    "price" numeric,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."menu_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."messages_whatsapp" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reservation_id" "uuid",
    "customer_phone" "text" NOT NULL,
    "direction" "text" NOT NULL,
    "status" "text" DEFAULT 'queued'::"text" NOT NULL,
    "message_type" "text" DEFAULT 'text'::"text" NOT NULL,
    "message_body" "text" NOT NULL,
    "template_name" "text",
    "meta_message_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "media_url" "text",
    "media_mime" "text",
    CONSTRAINT "messages_whatsapp_direction_check" CHECK (("direction" = ANY (ARRAY['outbound'::"text", 'inbound'::"text"]))),
    CONSTRAINT "messages_whatsapp_status_check" CHECK (("status" = ANY (ARRAY['queued'::"text", 'sent'::"text", 'delivered'::"text", 'read'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."messages_whatsapp" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "reservation_id" "uuid" NOT NULL,
    "notification_method" "text" NOT NULL,
    "recipient_id" "text" NOT NULL,
    "status" "text" DEFAULT 'sent'::"text" NOT NULL,
    "message_type" "text",
    "media_url" "text",
    "error_message" "text",
    "sent_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "notification_logs_notification_method_check" CHECK (("notification_method" = ANY (ARRAY['telegram'::"text", 'whatsapp'::"text", 'email'::"text"]))),
    CONSTRAINT "notification_logs_status_check" CHECK (("status" = ANY (ARRAY['sent'::"text", 'failed'::"text", 'pending'::"text"])))
);


ALTER TABLE "public"."notification_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_audio_jobs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "shift_id" "uuid",
    "kind" "text" NOT NULL,
    "lang" "text",
    "audio_object_path" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "locked_at" timestamp with time zone,
    "started_at" timestamp with time zone,
    "finished_at" timestamp with time zone,
    "error" "text",
    "transcript" "text",
    "extracted_json" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_by_auth_user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "target_id" "uuid",
    "error_message" "text",
    "json_result" "jsonb",
    CONSTRAINT "ops_audio_jobs_kind_check" CHECK (("kind" = ANY (ARRAY['briefing'::"text", 'debrief'::"text"]))),
    CONSTRAINT "ops_audio_jobs_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'processing'::"text", 'done'::"text", 'error'::"text"])))
);


ALTER TABLE "public"."ops_audio_jobs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_departments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "color" "text",
    "sort_order" smallint DEFAULT 100 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ops_departments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_memory_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "shift_id" "uuid",
    "kind" "text",
    "service_date" "date",
    "category" "text" DEFAULT 'note'::"text" NOT NULL,
    "title" "text" DEFAULT 'Untitled'::"text" NOT NULL,
    "details" "jsonb",
    "source_job_id" "uuid" DEFAULT '00000000-0000-0000-0000-000000000000'::"uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "scope" "text",
    "summary" "text",
    "entity_type" "text",
    "entity_id" "uuid",
    "entity_label" "text",
    "time_start" timestamp with time zone,
    "time_end" timestamp with time zone,
    "importance" integer,
    "confidence" numeric,
    "evidence" "jsonb",
    "source" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ops_memory_items_kind_check" CHECK (("kind" = ANY (ARRAY['briefing'::"text", 'debrief'::"text"])))
);


ALTER TABLE "public"."ops_memory_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_memory_jobs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "source_type" "text" DEFAULT 'audio_job_done'::"text" NOT NULL,
    "source_ref" "uuid",
    "status" "text" DEFAULT 'queued'::"text" NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "locked_at" timestamp with time zone,
    "started_at" timestamp with time zone,
    "finished_at" timestamp with time zone,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ops_memory_jobs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_memory_rollups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "period" "text" NOT NULL,
    "period_start" "date" NOT NULL,
    "summary" "text" NOT NULL,
    "stats" "jsonb",
    "source_job_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ops_memory_rollups_period_check" CHECK (("period" = ANY (ARRAY['daily'::"text", 'weekly'::"text"])))
);


ALTER TABLE "public"."ops_memory_rollups" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_role_area_rules" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "role_id" "uuid" NOT NULL,
    "mode" "text" DEFAULT 'ANY'::"text" NOT NULL,
    "allowed_area_ids" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ops_role_area_rules_mode_check" CHECK (("mode" = ANY (ARRAY['ANY'::"text", 'ONLY_LIST'::"text"])))
);


ALTER TABLE "public"."ops_role_area_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_roles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "department_id" "uuid",
    "name" "text" NOT NULL,
    "color" "text",
    "sort_order" smallint DEFAULT 100 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ops_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_service_order_deliveries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "staff_id" "uuid",
    "phone" "text",
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "opened_at" timestamp with time zone,
    "sent_at" timestamp with time zone,
    "meta" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ops_service_order_deliveries_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'opened'::"text", 'sent_manual'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."ops_service_order_deliveries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ops_service_orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "service_date" "date" NOT NULL,
    "title" "text" DEFAULT 'Ordine di servizio'::"text" NOT NULL,
    "message" "text" NOT NULL,
    "attachment_path" "text",
    "attachment_name" "text",
    "attachment_mime" "text",
    "targets" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_by_auth_user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ops_service_orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."service_shift_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shift_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "area_id" "uuid",
    "start_time" time without time zone,
    "end_time" time without time zone,
    "is_floating" boolean DEFAULT false NOT NULL,
    "priority" smallint DEFAULT 100 NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."service_shift_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."service_shift_checkins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shift_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "check_in_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "check_out_at" timestamp with time zone,
    "status" "text" DEFAULT 'present'::"text" NOT NULL
);


ALTER TABLE "public"."service_shift_checkins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."service_shifts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "service_date" "date" NOT NULL,
    "label" "text" DEFAULT 'Servizio'::"text" NOT NULL,
    "expected_pax" integer,
    "peak_start" time without time zone,
    "peak_end" time without time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."service_shifts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."shift_briefings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shift_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "created_by_auth_user_id" "uuid",
    "input_text" "text",
    "transcript" "text",
    "audio_path" "text",
    "plan_json" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "rules_binding" boolean DEFAULT true NOT NULL,
    "tactics_flexible" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "audio_object_path" "text"
);


ALTER TABLE "public"."shift_briefings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."shift_debriefs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "shift_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "created_by_auth_user_id" "uuid",
    "input_text" "text",
    "transcript" "text",
    "audio_path" "text",
    "outcome_json" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "audio_object_path" "text"
);


ALTER TABLE "public"."shift_debriefs" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."ops_shift_summary" AS
 SELECT "restaurant_id",
    "service_date",
    "id" AS "shift_id",
    "expected_pax",
    "peak_start",
    "peak_end",
    ( SELECT "count"(*) AS "count"
           FROM "public"."service_shift_assignments" "a"
          WHERE ("a"."shift_id" = "ss"."id")) AS "planned_assignments",
    ( SELECT "count"(*) AS "count"
           FROM "public"."service_shift_checkins" "c"
          WHERE (("c"."shift_id" = "ss"."id") AND ("c"."check_out_at" IS NULL))) AS "present_staff",
    ( SELECT "max"("b"."created_at") AS "max"
           FROM "public"."shift_briefings" "b"
          WHERE ("b"."shift_id" = "ss"."id")) AS "last_briefing_at",
    ( SELECT "max"("d"."created_at") AS "max"
           FROM "public"."shift_debriefs" "d"
          WHERE ("d"."shift_id" = "ss"."id")) AS "last_debrief_at"
   FROM "public"."service_shifts" "ss";


ALTER VIEW "public"."ops_shift_summary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."playbook_rules" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "rule_json" "jsonb" NOT NULL,
    "evidence" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."playbook_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pos_table_state" (
    "table_id" "uuid" NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "has_order" boolean DEFAULT false NOT NULL,
    "last_order_at" timestamp with time zone,
    "ticket_id" "text",
    "amount" numeric,
    "paid" boolean DEFAULT false NOT NULL,
    "paid_at" timestamp with time zone,
    "source" "text",
    "note" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "courses" "jsonb",
    "courses_updated_at" timestamp with time zone
);


ALTER TABLE "public"."pos_table_state" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reservations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "phone" "text" NOT NULL,
    "date" "text" NOT NULL,
    "time" "text" NOT NULL,
    "pax" integer NOT NULL,
    "status" "text" DEFAULT 'confirmed'::"text" NOT NULL,
    "special_requests" "text",
    "created_at" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    "email" "text",
    "guests_adults" integer DEFAULT 1,
    "guests_children" integer DEFAULT 0,
    "area" "text" DEFAULT 'sala_principale'::"text",
    "overbooking_status" character varying(50) DEFAULT 'confirmed'::character varying,
    "table_number" bigint,
    "check_in_at" timestamp with time zone,
    "check_out_at" timestamp with time zone,
    "notes" "text",
    "adults" integer,
    "children" integer,
    "qr_url" "text",
    "meta" "jsonb" DEFAULT '{}'::"jsonb",
    "source" "text" DEFAULT 'chat'::"text",
    "restaurant_id" "uuid",
    "qr_image_url" "text",
    "customer_id" "uuid",
    "area_id" "uuid",
    "notification_method" "text" DEFAULT 'telegram'::"text",
    "notification_sent_at" timestamp with time zone,
    "notification_error" "text",
    "checked_in_at" timestamp with time zone,
    "checked_in_by_telegram_user_id" "text",
    "updated_at" timestamp with time zone,
    CONSTRAINT "reservations_notification_method_check" CHECK (("notification_method" = ANY (ARRAY['telegram'::"text", 'whatsapp'::"text", 'email'::"text"]))),
    CONSTRAINT "reservations_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'confirmed'::"text", 'arriving'::"text", 'completed'::"text", 'cancelled'::"text", 'waiting_list'::"text"])))
);


ALTER TABLE "public"."reservations" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."reservations_effective" AS
 WITH "norm" AS (
         SELECT "r"."id",
            "r"."name",
            "r"."phone",
            "r"."date",
            "r"."time",
            "r"."pax",
            "r"."status",
            "r"."special_requests",
            "r"."created_at",
            "r"."email",
            "r"."guests_adults",
            "r"."guests_children",
            "r"."area",
            "r"."overbooking_status",
            "r"."table_number",
            "r"."check_in_at",
            "r"."check_out_at",
            "r"."notes",
            "r"."adults",
            "r"."children",
            "r"."qr_url",
            "r"."meta",
            "r"."source",
            "r"."restaurant_id",
            "r"."qr_image_url",
            "r"."customer_id",
            "r"."area_id",
            "r"."notification_method",
            "r"."notification_sent_at",
            "r"."notification_error",
            "r"."checked_in_at",
            "r"."checked_in_by_telegram_user_id",
            "r"."updated_at",
                CASE
                    WHEN ("r"."date" ~ '^\d{4}-\d{2}-\d{2}$'::"text") THEN ("r"."date")::"date"
                    ELSE NULL::"date"
                END AS "date_d",
                CASE
                    WHEN ("r"."time" ~ '^\d{2}:\d{2}$'::"text") THEN ("r"."time")::time without time zone
                    ELSE NULL::time without time zone
                END AS "time_t"
           FROM "public"."reservations" "r"
        ), "sched" AS (
         SELECT "n"."id",
            "n"."name",
            "n"."phone",
            "n"."date",
            "n"."time",
            "n"."pax",
            "n"."status",
            "n"."special_requests",
            "n"."created_at",
            "n"."email",
            "n"."guests_adults",
            "n"."guests_children",
            "n"."area",
            "n"."overbooking_status",
            "n"."table_number",
            "n"."check_in_at",
            "n"."check_out_at",
            "n"."notes",
            "n"."adults",
            "n"."children",
            "n"."qr_url",
            "n"."meta",
            "n"."source",
            "n"."restaurant_id",
            "n"."qr_image_url",
            "n"."customer_id",
            "n"."area_id",
            "n"."notification_method",
            "n"."notification_sent_at",
            "n"."notification_error",
            "n"."checked_in_at",
            "n"."checked_in_by_telegram_user_id",
            "n"."updated_at",
            "n"."date_d",
            "n"."time_t",
                CASE
                    WHEN (("n"."date_d" IS NOT NULL) AND ("n"."time_t" IS NOT NULL)) THEN (("n"."date_d")::timestamp without time zone + ("n"."time_t")::interval)
                    ELSE NULL::timestamp without time zone
                END AS "sched_ts"
           FROM "norm" "n"
        )
 SELECT "id",
    "name",
    "phone",
    "date",
    "time",
    "pax",
    "status",
    "special_requests",
    "created_at",
    "email",
    "guests_adults",
    "guests_children",
    "area",
    "overbooking_status",
    "table_number",
    "check_in_at",
    "check_out_at",
    "notes",
    "adults",
    "children",
    "qr_url",
    "meta",
    "source",
    "restaurant_id",
    "qr_image_url",
    "customer_id",
    "area_id",
    "notification_method",
    "notification_sent_at",
    "notification_error",
    "checked_in_at",
    "checked_in_by_telegram_user_id",
    "updated_at",
    "date_d",
    "time_t",
    "sched_ts",
        CASE
            WHEN ("status" = ANY (ARRAY['cancelled'::"text", 'completed'::"text", 'waiting_list'::"text"])) THEN "status"
            WHEN (("status" = 'confirmed'::"text") AND ("table_number" IS NOT NULL)) THEN 'assigned'::"text"
            ELSE "status"
        END AS "stage",
        CASE
            WHEN ("status" = ANY (ARRAY['cancelled'::"text", 'completed'::"text", 'waiting_list'::"text"])) THEN "status"
            WHEN (("status" = 'confirmed'::"text") AND ("sched_ts" IS NOT NULL) AND ("date_d" = CURRENT_DATE) AND (((EXTRACT(epoch FROM ((("now"() AT TIME ZONE 'Europe/Rome'::"text"))::timestamp with time zone - ("sched_ts" AT TIME ZONE 'Europe/Rome'::"text"))) / (60)::numeric) >= ('-15'::integer)::numeric) AND ((EXTRACT(epoch FROM ((("now"() AT TIME ZONE 'Europe/Rome'::"text"))::timestamp with time zone - ("sched_ts" AT TIME ZONE 'Europe/Rome'::"text"))) / (60)::numeric) <= (10)::numeric))) THEN 'arriving'::"text"
            WHEN (("status" = 'confirmed'::"text") AND ("table_number" IS NOT NULL)) THEN 'assigned'::"text"
            ELSE "status"
        END AS "effective_status",
        CASE
            WHEN (("sched_ts" IS NOT NULL) AND ("date_d" = CURRENT_DATE)) THEN ("round"((EXTRACT(epoch FROM ((("now"() AT TIME ZONE 'Europe/Rome'::"text"))::timestamp with time zone - ("sched_ts" AT TIME ZONE 'Europe/Rome'::"text"))) / (60)::numeric)))::integer
            ELSE NULL::integer
        END AS "minutes_from_time"
   FROM "sched" "s";


ALTER VIEW "public"."reservations_effective" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_ai_config" (
    "restaurant_id" "uuid" NOT NULL,
    "language" "text" DEFAULT 'it'::"text",
    "tone" "text" DEFAULT 'professional'::"text",
    "allow_auto_actions" boolean DEFAULT false,
    "max_actions_per_day" integer DEFAULT 200,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "late_grace_min" integer DEFAULT 15 NOT NULL,
    "no_show_min" integer DEFAULT 30 NOT NULL,
    "release_table_min" integer DEFAULT 30 NOT NULL,
    "long_occ_min" integer DEFAULT 110 NOT NULL,
    "notify_channels" "jsonb" DEFAULT '{"cockpit": true, "telegram": false, "whatsapp": false}'::"jsonb" NOT NULL,
    CONSTRAINT "restaurant_ai_config_minutes_check" CHECK (((("late_grace_min" >= 1) AND ("late_grace_min" <= 180)) AND (("no_show_min" >= 5) AND ("no_show_min" <= 240)) AND (("release_table_min" >= 5) AND ("release_table_min" <= 240)) AND (("long_occ_min" >= 30) AND ("long_occ_min" <= 400))))
);


ALTER TABLE "public"."restaurant_ai_config" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_areas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "max_tables" integer DEFAULT 10,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."restaurant_areas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_closures" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."restaurant_closures" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_hours" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "dow" integer NOT NULL,
    "open_time" time without time zone NOT NULL,
    "close_time" time without time zone NOT NULL,
    "slot_minutes" integer DEFAULT 15 NOT NULL,
    "is_closed" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "restaurant_hours_dow_check" CHECK ((("dow" >= 0) AND ("dow" <= 6)))
);


ALTER TABLE "public"."restaurant_hours" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_member_invites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "full_name" "text",
    "email" "text" NOT NULL,
    "role" "text" DEFAULT 'staff'::"text" NOT NULL,
    "phone" "text",
    "telegram_chat_id" "text",
    "token" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone,
    "accepted_at" timestamp with time zone,
    "accepted_auth_user_id" "uuid"
);


ALTER TABLE "public"."restaurant_member_invites" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "auth_user_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "phone" "text",
    "telegram_chat_id" "text",
    "email" "text",
    "full_name" "text",
    CONSTRAINT "restaurant_members_role_check" CHECK (("role" = ANY (ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'staff'::"text"])))
);


ALTER TABLE "public"."restaurant_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."restaurant_settings" (
    "id" bigint NOT NULL,
    "opening_time" time without time zone,
    "closing_time" time without time zone,
    "closed_days" "text"[] DEFAULT '{}'::"text"[],
    "global_capacity" integer DEFAULT 200,
    "enable_time_slots" boolean DEFAULT false,
    "lunch_start_time" time without time zone DEFAULT '11:00:00'::time without time zone,
    "lunch_end_time" time without time zone DEFAULT '15:00:00'::time without time zone,
    "evening_start_time" time without time zone DEFAULT '19:00:00'::time without time zone,
    "evening_end_time" time without time zone DEFAULT '23:00:00'::time without time zone,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "restaurant_id" "uuid" NOT NULL
);


ALTER TABLE "public"."restaurant_settings" OWNER TO "postgres";


ALTER TABLE "public"."restaurant_settings" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."restaurant_settings_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."retraining_jobs" (
    "id" bigint NOT NULL,
    "job_id" "text" NOT NULL,
    "status" "text" DEFAULT 'queued'::"text",
    "training_count" integer DEFAULT 0,
    "patterns_found" integer DEFAULT 0,
    "error" "text",
    "created_at" timestamp with time zone DEFAULT "timezone"('utc'::"text", "now"()),
    "completed_at" timestamp with time zone,
    CONSTRAINT "retraining_jobs_status_check" CHECK (("status" = ANY (ARRAY['queued'::"text", 'processing'::"text", 'completed'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."retraining_jobs" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."retraining_jobs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."retraining_jobs_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."retraining_jobs_id_seq" OWNED BY "public"."retraining_jobs"."id";



CREATE TABLE IF NOT EXISTS "public"."staff_absences" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "date_from" "date" NOT NULL,
    "date_to" "date" NOT NULL,
    "kind" "text" NOT NULL,
    "note" "text",
    "created_by_auth_user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "staff_absences_date_check" CHECK (("date_to" >= "date_from")),
    CONSTRAINT "staff_absences_kind_check" CHECK (("kind" = ANY (ARRAY['rest'::"text", 'sick'::"text", 'vacation'::"text", 'training'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."staff_absences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_allocation" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "shift_date" "date" NOT NULL,
    "shift_time" "text",
    "role" "text",
    "count_allocated" integer,
    "count_recommended_by_ai" integer,
    "actual_efficiency" numeric,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."staff_allocation" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_people" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "phone" "text",
    "roles" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "skills" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "preferred_area_ids" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "department_id" "uuid",
    "role_id" "uuid",
    "job_title" "text",
    "allowed_area_ids" "uuid"[] DEFAULT '{}'::"uuid"[] NOT NULL
);


ALTER TABLE "public"."staff_people" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "table_id" "uuid" NOT NULL,
    "event_type" "text" NOT NULL,
    "source" "text" NOT NULL,
    "event_time" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "restaurant_id" "uuid" NOT NULL
);


ALTER TABLE "public"."table_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_events_orphans" (
    "id" "uuid",
    "table_id" "uuid",
    "event_type" "text",
    "source" "text",
    "event_time" timestamp with time zone,
    "created_at" timestamp with time zone,
    "restaurant_id" "uuid",
    "archived_at" timestamp with time zone
);


ALTER TABLE "public"."table_events_orphans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_layouts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "area_id" "uuid" NOT NULL,
    "restaurant_id" "uuid",
    "name" "text" DEFAULT 'layout'::"text",
    "layout_data" "jsonb" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "public"."table_layouts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_occupancy" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "table_number" integer NOT NULL,
    "area_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'available'::"text",
    "current_reservation_id" "uuid",
    "check_in_time" timestamp with time zone,
    "estimated_check_out" timestamp with time zone,
    "actual_check_out" timestamp with time zone,
    "guests_count" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "capacity" integer DEFAULT 2 NOT NULL,
    "fully_seated" boolean DEFAULT false,
    "fully_seated_at" timestamp with time zone,
    "restaurant_id" "uuid",
    "x" integer DEFAULT 0 NOT NULL,
    "y" integer DEFAULT 0 NOT NULL,
    "w" integer DEFAULT 120 NOT NULL,
    "h" integer DEFAULT 80 NOT NULL,
    "rotation" integer DEFAULT 0 NOT NULL,
    "shape" "text" DEFAULT 'square'::"text" NOT NULL,
    "locked" boolean DEFAULT false NOT NULL,
    "table_label" "text",
    CONSTRAINT "table_occupancy_h_positive" CHECK (("h" > 0)),
    CONSTRAINT "table_occupancy_status_check" CHECK (("status" = ANY (ARRAY['available'::"text", 'occupied'::"text", 'arriving'::"text", 'reserved'::"text", 'unavailable'::"text", 'merged'::"text", 'extended_stay'::"text"]))),
    CONSTRAINT "table_occupancy_w_positive" CHECK (("w" > 0))
);


ALTER TABLE "public"."table_occupancy" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_performance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "table_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "avg_occupied_time_minutes" numeric,
    "turnover_count" integer,
    "total_revenue" numeric,
    "customer_satisfaction_avg" numeric,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."table_performance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."table_positions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "area_id" "uuid" NOT NULL,
    "table_id" "uuid" NOT NULL,
    "position_x" numeric(10,2) DEFAULT 0 NOT NULL,
    "position_y" numeric(10,2) DEFAULT 0 NOT NULL,
    "width" numeric(10,2) DEFAULT 100 NOT NULL,
    "height" numeric(10,2) DEFAULT 100 NOT NULL,
    "rotation" numeric(5,2) DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."table_positions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."telegram_logs" (
    "id" bigint NOT NULL,
    "chat_id" bigint,
    "update_id" bigint,
    "command" "text",
    "message_text" "text",
    "response_sent" "text",
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."telegram_logs" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."telegram_logs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."telegram_logs_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."telegram_logs_id_seq" OWNED BY "public"."telegram_logs"."id";



CREATE TABLE IF NOT EXISTS "public"."telegram_users" (
    "id" bigint NOT NULL,
    "first_name" "text",
    "username" "text",
    "language_code" "text",
    "joined_at" timestamp with time zone DEFAULT "now"(),
    "last_active" timestamp with time zone DEFAULT "now"(),
    "active" boolean DEFAULT true,
    "restaurant_id" "uuid",
    "registration_code" "text"
);


ALTER TABLE "public"."telegram_users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."telegram_webhook_logs" (
    "id" bigint NOT NULL,
    "token" "text" NOT NULL,
    "update_id" bigint NOT NULL,
    "user_id" bigint,
    "user_name" "text",
    "chat_id" bigint NOT NULL,
    "chat_type" "text",
    "message_type" "text",
    "text_preview" "text",
    "file_ids" "text",
    "contact_phone" "text",
    "location_data" "jsonb",
    "raw_data" "jsonb",
    "processed" boolean DEFAULT false,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."telegram_webhook_logs" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."telegram_webhook_logs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."telegram_webhook_logs_id_seq" OWNER TO "postgres";


ALTER SEQUENCE "public"."telegram_webhook_logs_id_seq" OWNED BY "public"."telegram_webhook_logs"."id";



CREATE TABLE IF NOT EXISTS "public"."time_slots" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "day_of_week" "text" NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "max_capacity" integer DEFAULT 100,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "updated_at" timestamp without time zone DEFAULT "now"(),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."time_slots" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_settings" (
    "auth_user_id" "uuid" NOT NULL,
    "active_restaurant_id" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."waiting_list" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" character varying(255) NOT NULL,
    "phone" character varying(20),
    "reservation_date" "date" NOT NULL,
    "reservation_time" time without time zone NOT NULL,
    "party_size" integer,
    "status" character varying(50) DEFAULT 'pending'::character varying,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "restaurant_id" "uuid"
);


ALTER TABLE "public"."waiting_list" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."weather_integration" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "restaurant_id" "uuid" NOT NULL,
    "date" "date" NOT NULL,
    "weather_code" "text",
    "temperature" numeric,
    "rain_percentage" numeric,
    "expected_occupancy_impact" numeric,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."weather_integration" OWNER TO "postgres";


ALTER TABLE ONLY "public"."admin_notifications" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."admin_notifications_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."ai_docs" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."ai_docs_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."analytics_predictions" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."analytics_predictions_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."cockpit_anomaly_alerts" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."cockpit_anomaly_alerts_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."cockpit_hourly_snapshots" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."cockpit_hourly_snapshots_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."cockpit_table_performance" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."cockpit_table_performance_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."director_notifications_log" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."director_notifications_log_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."retraining_jobs" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."retraining_jobs_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."telegram_logs" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."telegram_logs_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."telegram_webhook_logs" ALTER COLUMN "id" SET DEFAULT "nextval"('"public"."telegram_webhook_logs_id_seq"'::"regclass");



ALTER TABLE ONLY "public"."admin_notifications"
    ADD CONSTRAINT "admin_notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_action_drafts"
    ADD CONSTRAINT "ai_action_drafts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_alerts_log"
    ADD CONSTRAINT "ai_alerts_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_docs"
    ADD CONSTRAINT "ai_docs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_embeddings"
    ADD CONSTRAINT "ai_embeddings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_retrain_state"
    ADD CONSTRAINT "ai_retrain_state_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."analytics_daily_summary"
    ADD CONSTRAINT "analytics_daily_summary_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."analytics_predictions"
    ADD CONSTRAINT "analytics_predictions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."analytics_predictions"
    ADD CONSTRAINT "analytics_predictions_restaurant_id_prediction_date_key" UNIQUE ("restaurant_id", "prediction_date");



ALTER TABLE ONLY "public"."analytics_snapshots"
    ADD CONSTRAINT "analytics_snapshots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cockpit_anomaly_alerts"
    ADD CONSTRAINT "cockpit_anomaly_alerts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cockpit_hourly_snapshots"
    ADD CONSTRAINT "cockpit_hourly_snapshots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cockpit_hourly_snapshots"
    ADD CONSTRAINT "cockpit_hourly_snapshots_restaurant_id_snapshot_date_snapsh_key" UNIQUE ("restaurant_id", "snapshot_date", "snapshot_hour");



ALTER TABLE ONLY "public"."cockpit_table_performance"
    ADD CONSTRAINT "cockpit_table_performance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cockpit_table_performance"
    ADD CONSTRAINT "cockpit_table_performance_restaurant_id_table_id_key" UNIQUE ("restaurant_id", "table_id");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."day_schedules"
    ADD CONSTRAINT "day_schedules_day_of_week_key" UNIQUE ("day_of_week");



ALTER TABLE ONLY "public"."day_schedules"
    ADD CONSTRAINT "day_schedules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."director_notifications_log"
    ADD CONSTRAINT "director_notifications_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_campaign_recipients"
    ADD CONSTRAINT "email_campaign_recipients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_campaigns"
    ADD CONSTRAINT "email_campaigns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."interaction_logs"
    ADD CONSTRAINT "interaction_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."messages_whatsapp"
    ADD CONSTRAINT "messages_whatsapp_pkey" PRIMARY KEY ("id");



ALTER TABLE "public"."messages_whatsapp"
    ADD CONSTRAINT "messages_whatsapp_restaurant_id_required" CHECK (("restaurant_id" IS NOT NULL)) NOT VALID;



ALTER TABLE ONLY "public"."notification_logs"
    ADD CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_audio_jobs"
    ADD CONSTRAINT "ops_audio_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_departments"
    ADD CONSTRAINT "ops_departments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_departments"
    ADD CONSTRAINT "ops_departments_restaurant_id_name_key" UNIQUE ("restaurant_id", "name");



ALTER TABLE ONLY "public"."ops_memory_items"
    ADD CONSTRAINT "ops_memory_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_memory_jobs"
    ADD CONSTRAINT "ops_memory_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_memory_rollups"
    ADD CONSTRAINT "ops_memory_rollups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_memory_rollups"
    ADD CONSTRAINT "ops_memory_rollups_restaurant_id_period_period_start_key" UNIQUE ("restaurant_id", "period", "period_start");



ALTER TABLE ONLY "public"."ops_memory_rollups"
    ADD CONSTRAINT "ops_memory_rollups_uniq_rest_period_start" UNIQUE ("restaurant_id", "period", "period_start");



ALTER TABLE ONLY "public"."ops_role_area_rules"
    ADD CONSTRAINT "ops_role_area_rules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_role_area_rules"
    ADD CONSTRAINT "ops_role_area_rules_role_id_key" UNIQUE ("role_id");



ALTER TABLE ONLY "public"."ops_roles"
    ADD CONSTRAINT "ops_roles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_roles"
    ADD CONSTRAINT "ops_roles_restaurant_id_name_key" UNIQUE ("restaurant_id", "name");



ALTER TABLE ONLY "public"."ops_service_order_deliveries"
    ADD CONSTRAINT "ops_service_order_deliveries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ops_service_orders"
    ADD CONSTRAINT "ops_service_orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."playbook_rules"
    ADD CONSTRAINT "playbook_rules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pos_table_state"
    ADD CONSTRAINT "pos_table_state_pkey" PRIMARY KEY ("table_id");



ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_pkey" PRIMARY KEY ("id");



ALTER TABLE "public"."reservations"
    ADD CONSTRAINT "reservations_restaurant_id_required" CHECK (("restaurant_id" IS NOT NULL)) NOT VALID;



ALTER TABLE ONLY "public"."restaurant_ai_config"
    ADD CONSTRAINT "restaurant_ai_config_pkey" PRIMARY KEY ("restaurant_id");



ALTER TABLE ONLY "public"."restaurant_areas"
    ADD CONSTRAINT "restaurant_areas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_closures"
    ADD CONSTRAINT "restaurant_closures_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_closures"
    ADD CONSTRAINT "restaurant_closures_restaurant_id_date_key" UNIQUE ("restaurant_id", "date");



ALTER TABLE ONLY "public"."restaurant_hours"
    ADD CONSTRAINT "restaurant_hours_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_hours"
    ADD CONSTRAINT "restaurant_hours_restaurant_id_dow_key" UNIQUE ("restaurant_id", "dow");



ALTER TABLE ONLY "public"."restaurant_member_invites"
    ADD CONSTRAINT "restaurant_member_invites_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_member_invites"
    ADD CONSTRAINT "restaurant_member_invites_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."restaurant_members"
    ADD CONSTRAINT "restaurant_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_members"
    ADD CONSTRAINT "restaurant_members_restaurant_user_unique" UNIQUE ("restaurant_id", "user_id");



ALTER TABLE ONLY "public"."restaurant_settings"
    ADD CONSTRAINT "restaurant_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurant_settings"
    ADD CONSTRAINT "restaurant_settings_restaurant_id_unique" UNIQUE ("restaurant_id");



ALTER TABLE ONLY "public"."restaurants"
    ADD CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."restaurants"
    ADD CONSTRAINT "restaurants_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."retraining_jobs"
    ADD CONSTRAINT "retraining_jobs_job_id_key" UNIQUE ("job_id");



ALTER TABLE ONLY "public"."retraining_jobs"
    ADD CONSTRAINT "retraining_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."service_shift_assignments"
    ADD CONSTRAINT "service_shift_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."service_shift_checkins"
    ADD CONSTRAINT "service_shift_checkins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."service_shift_checkins"
    ADD CONSTRAINT "service_shift_checkins_shift_id_staff_id_key" UNIQUE ("shift_id", "staff_id");



ALTER TABLE ONLY "public"."service_shifts"
    ADD CONSTRAINT "service_shifts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."service_shifts"
    ADD CONSTRAINT "service_shifts_restaurant_id_service_date_key" UNIQUE ("restaurant_id", "service_date");



ALTER TABLE ONLY "public"."shift_briefings"
    ADD CONSTRAINT "shift_briefings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."shift_debriefs"
    ADD CONSTRAINT "shift_debriefs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff_absences"
    ADD CONSTRAINT "staff_absences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff_allocation"
    ADD CONSTRAINT "staff_allocation_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff_people"
    ADD CONSTRAINT "staff_people_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_events"
    ADD CONSTRAINT "table_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_layouts"
    ADD CONSTRAINT "table_layouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_occupancy"
    ADD CONSTRAINT "table_occupancy_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_performance"
    ADD CONSTRAINT "table_performance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_positions"
    ADD CONSTRAINT "table_positions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."telegram_logs"
    ADD CONSTRAINT "telegram_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."telegram_logs"
    ADD CONSTRAINT "telegram_logs_update_id_key" UNIQUE ("update_id");



ALTER TABLE ONLY "public"."telegram_users"
    ADD CONSTRAINT "telegram_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."telegram_users"
    ADD CONSTRAINT "telegram_users_registration_code_key" UNIQUE ("registration_code");



ALTER TABLE ONLY "public"."telegram_webhook_logs"
    ADD CONSTRAINT "telegram_webhook_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."telegram_webhook_logs"
    ADD CONSTRAINT "telegram_webhook_logs_update_id_key" UNIQUE ("update_id");



ALTER TABLE ONLY "public"."time_slots"
    ADD CONSTRAINT "time_slots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."table_positions"
    ADD CONSTRAINT "unique_table_position" UNIQUE ("area_id", "table_id");



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_pkey" PRIMARY KEY ("auth_user_id");



ALTER TABLE ONLY "public"."waiting_list"
    ADD CONSTRAINT "waiting_list_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."weather_integration"
    ADD CONSTRAINT "weather_integration_pkey" PRIMARY KEY ("id");



CREATE INDEX "ai_docs_content_trgm_idx" ON "public"."ai_docs" USING "gin" ("content" "public"."gin_trgm_ops");



CREATE UNIQUE INDEX "customers_restaurant_email_uidx" ON "public"."customers" USING "btree" ("restaurant_id", "lower"(("email")::"text")) WHERE (("restaurant_id" IS NOT NULL) AND ("email" IS NOT NULL) AND ("length"("btrim"(("email")::"text")) > 0) AND ("lower"(("email")::"text") !~~ 'noemail+%@example.com'::"text"));



CREATE INDEX "customers_restaurant_id_idx" ON "public"."customers" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "customers_restaurant_phone_uidx" ON "public"."customers" USING "btree" ("restaurant_id", "phone") WHERE (("restaurant_id" IS NOT NULL) AND ("length"("btrim"(COALESCE("phone", ''::"text"))) > 0) AND ("btrim"(COALESCE("phone", ''::"text")) <> '-'::"text"));



CREATE INDEX "email_campaign_recipients_campaign_id_idx" ON "public"."email_campaign_recipients" USING "btree" ("campaign_id");



CREATE INDEX "email_campaign_recipients_restaurant_id_idx" ON "public"."email_campaign_recipients" USING "btree" ("restaurant_id", "sent_at" DESC);



CREATE INDEX "email_campaigns_restaurant_id_idx" ON "public"."email_campaigns" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "idx_admin_notifications_created_at" ON "public"."admin_notifications" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_admin_notifications_read" ON "public"."admin_notifications" USING "btree" ("read");



CREATE INDEX "idx_admin_notifications_telegram_user_id" ON "public"."admin_notifications" USING "btree" ("telegram_user_id");



CREATE INDEX "idx_ai_docs_content" ON "public"."ai_docs" USING "gin" ("to_tsvector"('"italian"'::"regconfig", "content"));



CREATE INDEX "idx_ai_docs_tags" ON "public"."ai_docs" USING "gin" ("tags");



CREATE INDEX "idx_analytics_pred_date" ON "public"."analytics_predictions" USING "btree" ("prediction_date");



CREATE INDEX "idx_analytics_pred_restaurant" ON "public"."analytics_predictions" USING "btree" ("restaurant_id");



CREATE INDEX "idx_anomaly_restaurant" ON "public"."cockpit_anomaly_alerts" USING "btree" ("restaurant_id");



CREATE INDEX "idx_anomaly_severity" ON "public"."cockpit_anomaly_alerts" USING "btree" ("severity");



CREATE INDEX "idx_anomaly_table" ON "public"."cockpit_anomaly_alerts" USING "btree" ("table_id");



CREATE INDEX "idx_anomaly_unresolved" ON "public"."cockpit_anomaly_alerts" USING "btree" ("resolved_at") WHERE ("resolved_at" IS NULL);



CREATE INDEX "idx_cockpit_snap_date" ON "public"."cockpit_hourly_snapshots" USING "btree" ("snapshot_date");



CREATE INDEX "idx_cockpit_snap_restaurant" ON "public"."cockpit_hourly_snapshots" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "idx_customers_email" ON "public"."customers" USING "btree" ("email");



CREATE INDEX "idx_customers_phone" ON "public"."customers" USING "btree" ("phone");



CREATE INDEX "idx_customers_status" ON "public"."customers" USING "btree" ("status");



CREATE INDEX "idx_director_notif_restaurant" ON "public"."director_notifications_log" USING "btree" ("restaurant_id");



CREATE INDEX "idx_director_notif_timestamp" ON "public"."director_notifications_log" USING "btree" ("timestamp" DESC);



CREATE INDEX "idx_interaction_logs_created_at" ON "public"."interaction_logs" USING "btree" ("created_at");



CREATE INDEX "idx_interaction_logs_feedback" ON "public"."interaction_logs" USING "btree" ("user_feedback");



CREATE INDEX "idx_interaction_logs_user_message" ON "public"."interaction_logs" USING "gin" ("to_tsvector"('"italian"'::"regconfig", "user_message"));



CREATE INDEX "idx_messages_whatsapp_created_at" ON "public"."messages_whatsapp" USING "btree" ("created_at");



CREATE INDEX "idx_messages_whatsapp_phone" ON "public"."messages_whatsapp" USING "btree" ("customer_phone");



CREATE INDEX "idx_messages_whatsapp_reservation" ON "public"."messages_whatsapp" USING "btree" ("reservation_id");



CREATE INDEX "idx_messages_whatsapp_restaurant_id" ON "public"."messages_whatsapp" USING "btree" ("restaurant_id");



CREATE INDEX "idx_messages_whatsapp_restaurant_reservation" ON "public"."messages_whatsapp" USING "btree" ("restaurant_id", "reservation_id");



CREATE INDEX "idx_notification_logs_reservation" ON "public"."notification_logs" USING "btree" ("reservation_id");



CREATE INDEX "idx_notification_logs_restaurant" ON "public"."notification_logs" USING "btree" ("restaurant_id");



CREATE INDEX "idx_ops_audio_jobs_restaurant_status" ON "public"."ops_audio_jobs" USING "btree" ("restaurant_id", "status", "created_at");



CREATE INDEX "idx_ops_audio_jobs_shift" ON "public"."ops_audio_jobs" USING "btree" ("shift_id");



CREATE INDEX "idx_ops_audio_jobs_target_id" ON "public"."ops_audio_jobs" USING "btree" ("target_id");



CREATE INDEX "idx_ops_departments_active" ON "public"."ops_departments" USING "btree" ("restaurant_id", "is_active");



CREATE INDEX "idx_ops_departments_restaurant" ON "public"."ops_departments" USING "btree" ("restaurant_id");



CREATE INDEX "idx_ops_role_area_rules_restaurant" ON "public"."ops_role_area_rules" USING "btree" ("restaurant_id");



CREATE INDEX "idx_ops_roles_active" ON "public"."ops_roles" USING "btree" ("restaurant_id", "is_active");



CREATE INDEX "idx_ops_roles_department" ON "public"."ops_roles" USING "btree" ("restaurant_id", "department_id");



CREATE INDEX "idx_ops_roles_restaurant" ON "public"."ops_roles" USING "btree" ("restaurant_id");



CREATE INDEX "idx_ops_service_order_deliveries_order" ON "public"."ops_service_order_deliveries" USING "btree" ("order_id");



CREATE INDEX "idx_ops_service_order_deliveries_restaurant" ON "public"."ops_service_order_deliveries" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "idx_ops_service_orders_restaurant_created" ON "public"."ops_service_orders" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "idx_ops_service_orders_restaurant_date" ON "public"."ops_service_orders" USING "btree" ("restaurant_id", "service_date");



CREATE INDEX "idx_perf_restaurant" ON "public"."cockpit_table_performance" USING "btree" ("restaurant_id");



CREATE INDEX "idx_perf_slow" ON "public"."cockpit_table_performance" USING "btree" ("is_slow");



CREATE INDEX "idx_perf_table" ON "public"."cockpit_table_performance" USING "btree" ("table_id");



CREATE INDEX "idx_playbook_rules_restaurant" ON "public"."playbook_rules" USING "btree" ("restaurant_id");



CREATE INDEX "idx_reservations_notification_method" ON "public"."reservations" USING "btree" ("notification_method");



CREATE INDEX "idx_reservations_restaurant_date" ON "public"."reservations" USING "btree" ("restaurant_id", "date");



CREATE INDEX "idx_reservations_restaurant_date_time" ON "public"."reservations" USING "btree" ("restaurant_id", "date", "time");



CREATE INDEX "idx_restaurant_closures_restaurant_date" ON "public"."restaurant_closures" USING "btree" ("restaurant_id", "date");



CREATE INDEX "idx_restaurant_hours_restaurant" ON "public"."restaurant_hours" USING "btree" ("restaurant_id");



CREATE INDEX "idx_restaurant_members_restaurant" ON "public"."restaurant_members" USING "btree" ("restaurant_id");



CREATE INDEX "idx_restaurant_members_user" ON "public"."restaurant_members" USING "btree" ("auth_user_id");



CREATE INDEX "idx_restaurants_slug" ON "public"."restaurants" USING "btree" ("slug");



CREATE INDEX "idx_restaurants_telegram_user" ON "public"."restaurants" USING "btree" ("telegram_user_id");



CREATE INDEX "idx_retraining_jobs_created_at" ON "public"."retraining_jobs" USING "btree" ("created_at");



CREATE INDEX "idx_retraining_jobs_status" ON "public"."retraining_jobs" USING "btree" ("status");



CREATE INDEX "idx_service_shifts_restaurant_date" ON "public"."service_shifts" USING "btree" ("restaurant_id", "service_date");



CREATE INDEX "idx_shift_assignments_area" ON "public"."service_shift_assignments" USING "btree" ("restaurant_id", "area_id");



CREATE INDEX "idx_shift_assignments_restaurant" ON "public"."service_shift_assignments" USING "btree" ("restaurant_id");



CREATE INDEX "idx_shift_assignments_shift" ON "public"."service_shift_assignments" USING "btree" ("shift_id");



CREATE INDEX "idx_shift_briefings_restaurant" ON "public"."shift_briefings" USING "btree" ("restaurant_id");



CREATE INDEX "idx_shift_briefings_shift" ON "public"."shift_briefings" USING "btree" ("shift_id");



CREATE INDEX "idx_shift_checkins_restaurant" ON "public"."service_shift_checkins" USING "btree" ("restaurant_id");



CREATE INDEX "idx_shift_checkins_shift" ON "public"."service_shift_checkins" USING "btree" ("shift_id");



CREATE INDEX "idx_shift_debriefs_restaurant" ON "public"."shift_debriefs" USING "btree" ("restaurant_id");



CREATE INDEX "idx_shift_debriefs_shift" ON "public"."shift_debriefs" USING "btree" ("shift_id");



CREATE INDEX "idx_staff_absences_restaurant_range" ON "public"."staff_absences" USING "btree" ("restaurant_id", "date_from", "date_to");



CREATE INDEX "idx_staff_absences_staff_range" ON "public"."staff_absences" USING "btree" ("staff_id", "date_from", "date_to");



CREATE INDEX "idx_staff_people_active" ON "public"."staff_people" USING "btree" ("restaurant_id", "is_active");



CREATE INDEX "idx_staff_people_department" ON "public"."staff_people" USING "btree" ("restaurant_id", "department_id");



CREATE INDEX "idx_staff_people_restaurant" ON "public"."staff_people" USING "btree" ("restaurant_id");



CREATE INDEX "idx_staff_people_role" ON "public"."staff_people" USING "btree" ("restaurant_id", "role_id");



CREATE INDEX "idx_table_occupancy_area" ON "public"."table_occupancy" USING "btree" ("area_id");



CREATE INDEX "idx_table_occupancy_status" ON "public"."table_occupancy" USING "btree" ("status");



CREATE INDEX "idx_telegram_logs_chat_id" ON "public"."telegram_webhook_logs" USING "btree" ("chat_id");



CREATE INDEX "idx_telegram_logs_created_at" ON "public"."telegram_webhook_logs" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_telegram_logs_restaurant_id" ON "public"."telegram_logs" USING "btree" ("restaurant_id");



CREATE INDEX "idx_telegram_logs_update_id" ON "public"."telegram_webhook_logs" USING "btree" ("update_id");



CREATE INDEX "idx_telegram_logs_user_id" ON "public"."telegram_webhook_logs" USING "btree" ("user_id");



CREATE INDEX "idx_telegram_users_registration_code" ON "public"."telegram_users" USING "btree" ("registration_code");



CREATE INDEX "idx_telegram_users_restaurant_id" ON "public"."telegram_users" USING "btree" ("restaurant_id");



CREATE INDEX "idx_tp_area" ON "public"."table_positions" USING "btree" ("area_id");



CREATE INDEX "idx_tp_restaurant" ON "public"."table_positions" USING "btree" ("restaurant_id");



CREATE INDEX "idx_tp_table" ON "public"."table_positions" USING "btree" ("table_id");



CREATE INDEX "messages_whatsapp_restaurant_created_at_idx" ON "public"."messages_whatsapp" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "messages_whatsapp_restaurant_id_created_at_idx" ON "public"."messages_whatsapp" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "ops_memory_items_restaurant_created_idx" ON "public"."ops_memory_items" USING "btree" ("restaurant_id", "created_at" DESC);



CREATE INDEX "ops_memory_items_restaurant_idx" ON "public"."ops_memory_items" USING "btree" ("restaurant_id");



CREATE INDEX "ops_memory_items_scope_kind_idx" ON "public"."ops_memory_items" USING "btree" ("restaurant_id", "scope", "kind");



CREATE INDEX "ops_memory_items_service_date_idx" ON "public"."ops_memory_items" USING "btree" ("restaurant_id", "service_date");



CREATE INDEX "ops_memory_items_source_job_idx" ON "public"."ops_memory_items" USING "btree" ("source_job_id");



CREATE INDEX "ops_memory_items_time_start_idx" ON "public"."ops_memory_items" USING "btree" ("restaurant_id", "time_start" DESC);



CREATE INDEX "ops_memory_jobs_restaurant_idx" ON "public"."ops_memory_jobs" USING "btree" ("restaurant_id");



CREATE INDEX "ops_memory_jobs_restaurant_status_created_idx" ON "public"."ops_memory_jobs" USING "btree" ("restaurant_id", "status", "created_at");



CREATE INDEX "ops_memory_jobs_restaurant_status_idx" ON "public"."ops_memory_jobs" USING "btree" ("restaurant_id", "status", "created_at");



CREATE INDEX "ops_memory_jobs_status_created_idx" ON "public"."ops_memory_jobs" USING "btree" ("status", "created_at");



CREATE INDEX "ops_memory_rollups_period_idx" ON "public"."ops_memory_rollups" USING "btree" ("restaurant_id", "period", "period_start" DESC);



CREATE INDEX "ops_memory_rollups_restaurant_idx" ON "public"."ops_memory_rollups" USING "btree" ("restaurant_id");



CREATE INDEX "ops_memory_rollups_restaurant_period_idx" ON "public"."ops_memory_rollups" USING "btree" ("restaurant_id", "period", "period_start" DESC);



CREATE INDEX "ops_memory_rollups_restaurant_period_start_idx" ON "public"."ops_memory_rollups" USING "btree" ("restaurant_id", "period", "period_start" DESC);



CREATE INDEX "pos_table_state_paid_idx" ON "public"."pos_table_state" USING "btree" ("paid");



CREATE INDEX "pos_table_state_rest_idx" ON "public"."pos_table_state" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "pos_table_state_rest_table_ux" ON "public"."pos_table_state" USING "btree" ("restaurant_id", "table_id");



CREATE INDEX "pos_table_state_restaurant_id_idx" ON "public"."pos_table_state" USING "btree" ("restaurant_id");



CREATE INDEX "reservations_area_id_idx" ON "public"."reservations" USING "btree" ("area_id");



CREATE INDEX "reservations_customer_id_idx" ON "public"."reservations" USING "btree" ("customer_id");



CREATE INDEX "reservations_meta_idx" ON "public"."reservations" USING "gin" ("meta");



CREATE INDEX "reservations_restaurant_date_idx" ON "public"."reservations" USING "btree" ("restaurant_id", "date");



CREATE INDEX "reservations_restaurant_date_time_idx" ON "public"."reservations" USING "btree" ("restaurant_id", "date", "time");



CREATE UNIQUE INDEX "restaurant_ai_config_restaurant_id_uidx" ON "public"."restaurant_ai_config" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "restaurant_ai_config_restaurant_id_uq" ON "public"."restaurant_ai_config" USING "btree" ("restaurant_id");



CREATE INDEX "restaurant_member_invites_email_idx" ON "public"."restaurant_member_invites" USING "btree" ("email");



CREATE INDEX "restaurant_member_invites_restaurant_id_idx" ON "public"."restaurant_member_invites" USING "btree" ("restaurant_id");



CREATE INDEX "restaurant_member_invites_status_idx" ON "public"."restaurant_member_invites" USING "btree" ("status");



CREATE INDEX "restaurant_members_restaurant_auth_user_idx" ON "public"."restaurant_members" USING "btree" ("restaurant_id", "auth_user_id");



CREATE UNIQUE INDEX "restaurant_members_restaurant_email_uniq" ON "public"."restaurant_members" USING "btree" ("restaurant_id", "email");



CREATE INDEX "restaurant_members_restaurant_idx" ON "public"."restaurant_members" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "restaurant_members_unique" ON "public"."restaurant_members" USING "btree" ("restaurant_id", "auth_user_id");



CREATE INDEX "restaurant_members_user_idx" ON "public"."restaurant_members" USING "btree" ("auth_user_id");



CREATE INDEX "restaurant_settings_restaurant_id_idx" ON "public"."restaurant_settings" USING "btree" ("restaurant_id");



CREATE UNIQUE INDEX "service_shifts_one_per_day" ON "public"."service_shifts" USING "btree" ("restaurant_id", "service_date");



CREATE INDEX "table_events_restaurant_time_idx" ON "public"."table_events" USING "btree" ("restaurant_id", "event_time" DESC);



CREATE UNIQUE INDEX "uq_table_label_per_area_ci" ON "public"."table_occupancy" USING "btree" ("restaurant_id", "area_id", "lower"("table_label"));



CREATE UNIQUE INDEX "uq_table_number_per_area" ON "public"."table_occupancy" USING "btree" ("restaurant_id", "area_id", "table_number");



CREATE UNIQUE INDEX "uq_table_number_per_restaurant" ON "public"."table_occupancy" USING "btree" ("restaurant_id", "table_number");



CREATE OR REPLACE TRIGGER "trg_create_default_restaurant_settings" AFTER INSERT ON "public"."restaurants" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_restaurant_settings"();



CREATE OR REPLACE TRIGGER "trg_ops_audio_jobs_updated_at" BEFORE UPDATE ON "public"."ops_audio_jobs" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_departments_updated_at" BEFORE UPDATE ON "public"."ops_departments" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_memory_items_hardening" BEFORE INSERT OR UPDATE ON "public"."ops_memory_items" FOR EACH ROW EXECUTE FUNCTION "public"."ops_memory_items_hardening"();



CREATE OR REPLACE TRIGGER "trg_ops_memory_items_updated_at" BEFORE UPDATE ON "public"."ops_memory_items" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_memory_jobs_updated_at" BEFORE UPDATE ON "public"."ops_memory_jobs" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_memory_rollups_updated_at" BEFORE UPDATE ON "public"."ops_memory_rollups" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_role_area_rules_updated_at" BEFORE UPDATE ON "public"."ops_role_area_rules" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_roles_updated_at" BEFORE UPDATE ON "public"."ops_roles" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ops_service_orders_updated_at" BEFORE UPDATE ON "public"."ops_service_orders" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_playbook_rules_updated_at" BEFORE UPDATE ON "public"."playbook_rules" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_pos_table_state_updated_at" BEFORE UPDATE ON "public"."pos_table_state" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_reservations_set_updated_at" BEFORE UPDATE ON "public"."reservations" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_service_shifts_updated_at" BEFORE UPDATE ON "public"."service_shifts" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_set_table_events_restaurant_id" BEFORE INSERT ON "public"."table_events" FOR EACH ROW EXECUTE FUNCTION "public"."set_table_events_restaurant_id"();



CREATE OR REPLACE TRIGGER "trg_shift_assignments_updated_at" BEFORE UPDATE ON "public"."service_shift_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_staff_absences_updated_at" BEFORE UPDATE ON "public"."staff_absences" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_staff_people_updated_at" BEFORE UPDATE ON "public"."staff_people" FOR EACH ROW EXECUTE FUNCTION "public"."touch_updated_at"();



CREATE OR REPLACE TRIGGER "trg_sync_reservation_from_occupancy" AFTER INSERT OR UPDATE ON "public"."table_occupancy" FOR EACH ROW EXECUTE FUNCTION "public"."sync_reservation_from_occupancy"();



CREATE OR REPLACE TRIGGER "trg_sync_restaurant_members_user_ids" BEFORE INSERT OR UPDATE ON "public"."restaurant_members" FOR EACH ROW EXECUTE FUNCTION "public"."sync_restaurant_members_user_ids"();



ALTER TABLE ONLY "public"."ai_alerts_log"
    ADD CONSTRAINT "ai_alerts_log_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."ai_embeddings"
    ADD CONSTRAINT "ai_embeddings_doc_id_fkey" FOREIGN KEY ("doc_id") REFERENCES "public"."ai_docs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."analytics_snapshots"
    ADD CONSTRAINT "analytics_snapshots_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."email_campaign_recipients"
    ADD CONSTRAINT "email_campaign_recipients_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."email_campaigns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."email_campaign_recipients"
    ADD CONSTRAINT "email_campaign_recipients_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."email_campaign_recipients"
    ADD CONSTRAINT "email_campaign_recipients_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."email_campaigns"
    ADD CONSTRAINT "email_campaigns_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."email_campaigns"
    ADD CONSTRAINT "email_campaigns_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."messages_whatsapp"
    ADD CONSTRAINT "messages_whatsapp_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."messages_whatsapp"
    ADD CONSTRAINT "messages_whatsapp_restaurant_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."messages_whatsapp"
    ADD CONSTRAINT "messages_whatsapp_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_logs"
    ADD CONSTRAINT "notification_logs_reservation_id_fkey" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_logs"
    ADD CONSTRAINT "notification_logs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_audio_jobs"
    ADD CONSTRAINT "ops_audio_jobs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_audio_jobs"
    ADD CONSTRAINT "ops_audio_jobs_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "public"."service_shifts"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ops_departments"
    ADD CONSTRAINT "ops_departments_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_role_area_rules"
    ADD CONSTRAINT "ops_role_area_rules_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_role_area_rules"
    ADD CONSTRAINT "ops_role_area_rules_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."ops_roles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_roles"
    ADD CONSTRAINT "ops_roles_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."ops_departments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ops_roles"
    ADD CONSTRAINT "ops_roles_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_service_order_deliveries"
    ADD CONSTRAINT "ops_service_order_deliveries_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."ops_service_orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_service_order_deliveries"
    ADD CONSTRAINT "ops_service_order_deliveries_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ops_service_order_deliveries"
    ADD CONSTRAINT "ops_service_order_deliveries_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_people"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ops_service_orders"
    ADD CONSTRAINT "ops_service_orders_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."playbook_rules"
    ADD CONSTRAINT "playbook_rules_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pos_table_state"
    ADD CONSTRAINT "pos_table_state_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pos_table_state"
    ADD CONSTRAINT "pos_table_state_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."table_occupancy"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."restaurant_areas"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reservations"
    ADD CONSTRAINT "reservations_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."restaurant_closures"
    ADD CONSTRAINT "restaurant_closures_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_hours"
    ADD CONSTRAINT "restaurant_hours_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_member_invites"
    ADD CONSTRAINT "restaurant_member_invites_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_members"
    ADD CONSTRAINT "restaurant_members_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_members"
    ADD CONSTRAINT "restaurant_members_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_settings"
    ADD CONSTRAINT "restaurant_settings_restaurant_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."restaurant_settings"
    ADD CONSTRAINT "restaurant_settings_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shift_assignments"
    ADD CONSTRAINT "service_shift_assignments_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."restaurant_areas"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."service_shift_assignments"
    ADD CONSTRAINT "service_shift_assignments_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shift_assignments"
    ADD CONSTRAINT "service_shift_assignments_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "public"."service_shifts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shift_assignments"
    ADD CONSTRAINT "service_shift_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_people"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."service_shift_checkins"
    ADD CONSTRAINT "service_shift_checkins_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shift_checkins"
    ADD CONSTRAINT "service_shift_checkins_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "public"."service_shifts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shift_checkins"
    ADD CONSTRAINT "service_shift_checkins_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_people"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."service_shifts"
    ADD CONSTRAINT "service_shifts_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shift_briefings"
    ADD CONSTRAINT "shift_briefings_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shift_briefings"
    ADD CONSTRAINT "shift_briefings_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "public"."service_shifts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shift_debriefs"
    ADD CONSTRAINT "shift_debriefs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."shift_debriefs"
    ADD CONSTRAINT "shift_debriefs_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "public"."service_shifts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_absences"
    ADD CONSTRAINT "staff_absences_created_by_auth_user_id_fkey" FOREIGN KEY ("created_by_auth_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."staff_absences"
    ADD CONSTRAINT "staff_absences_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_absences"
    ADD CONSTRAINT "staff_absences_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_people"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_allocation"
    ADD CONSTRAINT "staff_allocation_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."staff_people"
    ADD CONSTRAINT "staff_people_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."ops_departments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."staff_people"
    ADD CONSTRAINT "staff_people_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_people"
    ADD CONSTRAINT "staff_people_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "public"."ops_roles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."table_events"
    ADD CONSTRAINT "table_events_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."table_occupancy"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."table_occupancy"
    ADD CONSTRAINT "table_occupancy_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."restaurant_areas"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."table_occupancy"
    ADD CONSTRAINT "table_occupancy_current_reservation_id_fkey" FOREIGN KEY ("current_reservation_id") REFERENCES "public"."reservations"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."table_performance"
    ADD CONSTRAINT "table_performance_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



ALTER TABLE ONLY "public"."telegram_logs"
    ADD CONSTRAINT "telegram_logs_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."telegram_users"
    ADD CONSTRAINT "telegram_users_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_active_restaurant_id_fkey" FOREIGN KEY ("active_restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_settings"
    ADD CONSTRAINT "user_settings_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."weather_integration"
    ADD CONSTRAINT "weather_integration_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id");



CREATE POLICY "Allow all" ON "public"."day_schedules" USING (true) WITH CHECK (true);



CREATE POLICY "Enable insert access for authenticated users" ON "public"."table_positions" FOR INSERT WITH CHECK (true);



CREATE POLICY "Enable read access for all users" ON "public"."table_positions" FOR SELECT USING (true);



CREATE POLICY "Enable update access for authenticated users" ON "public"."table_positions" FOR UPDATE USING (true) WITH CHECK (true);



CREATE POLICY "Service can insert notification logs" ON "public"."notification_logs" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "Service role manages telegram logs" ON "public"."telegram_logs" USING (("auth"."role"() = 'service_role'::"text"));



CREATE POLICY "Service role manages telegram users" ON "public"."telegram_users" USING (("auth"."role"() = 'service_role'::"text"));



CREATE POLICY "Users can view notification logs for their restaurants" ON "public"."notification_logs" FOR SELECT TO "authenticated" USING (("restaurant_id" IN ( SELECT "restaurant_members"."restaurant_id"
   FROM "public"."restaurant_members"
  WHERE ("restaurant_members"."auth_user_id" = "auth"."uid"()))));



CREATE POLICY "admins can manage memberships" ON "public"."restaurant_members" TO "authenticated" USING ("public"."is_restaurant_admin"("restaurant_id")) WITH CHECK ("public"."is_restaurant_admin"("restaurant_id"));



CREATE POLICY "admins can update restaurants" ON "public"."restaurants" FOR UPDATE TO "authenticated" USING ("public"."is_restaurant_admin"("id")) WITH CHECK ("public"."is_restaurant_admin"("id"));



CREATE POLICY "admins update settings" ON "public"."restaurant_settings" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "restaurant_settings"."restaurant_id") AND ("m"."user_id" = "auth"."uid"()) AND ("m"."role" = ANY (ARRAY['owner'::"text", 'admin'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "restaurant_settings"."restaurant_id") AND ("m"."user_id" = "auth"."uid"()) AND ("m"."role" = ANY (ARRAY['owner'::"text", 'admin'::"text"]))))));



CREATE POLICY "ai_config_insert" ON "public"."restaurant_ai_config" FOR INSERT WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ai_config_select" ON "public"."restaurant_ai_config" FOR SELECT USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ai_config_update" ON "public"."restaurant_ai_config" FOR UPDATE USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ai_docs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ai_docs_by_restaurant" ON "public"."ai_docs" USING (("restaurant_id" = "public"."current_restaurant_id"()));



ALTER TABLE "public"."ai_embeddings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ai_embeddings_by_restaurant" ON "public"."ai_embeddings" USING (("restaurant_id" = "public"."current_restaurant_id"()));



CREATE POLICY "allow all" ON "public"."table_layouts" USING (true);



CREATE POLICY "allow_system_logs" ON "public"."interaction_logs" FOR INSERT WITH CHECK (true);



CREATE POLICY "analytics_by_restaurant" ON "public"."analytics_daily_summary" USING (("restaurant_id" = "public"."current_restaurant_id"()));



ALTER TABLE "public"."analytics_daily_summary" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "analytics_pred_own_restaurant" ON "public"."analytics_predictions" USING ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."user_id" = "auth"."uid"()) AND ("rm"."restaurant_id" = "analytics_predictions"."restaurant_id"))))));



ALTER TABLE "public"."analytics_predictions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "areas_select_member" ON "public"."restaurant_areas" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "areas_select_members" ON "public"."restaurant_areas" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "restaurant_areas"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "areas_write_admin" ON "public"."restaurant_areas" TO "authenticated" USING ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"())) WITH CHECK ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"()));



CREATE POLICY "authenticated can insert restaurants" ON "public"."restaurants" FOR INSERT TO "authenticated" WITH CHECK (true);



ALTER TABLE "public"."cockpit_anomaly_alerts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cockpit_anomaly_own_restaurant" ON "public"."cockpit_anomaly_alerts" USING ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."user_id" = "auth"."uid"()) AND ("rm"."restaurant_id" = "cockpit_anomaly_alerts"."restaurant_id"))))));



ALTER TABLE "public"."cockpit_hourly_snapshots" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "cockpit_perf_own_restaurant" ON "public"."cockpit_table_performance" USING ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."user_id" = "auth"."uid"()) AND ("rm"."restaurant_id" = "cockpit_table_performance"."restaurant_id"))))));



CREATE POLICY "cockpit_snap_insert_on_own_restaurant" ON "public"."cockpit_hourly_snapshots" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."user_id" = "auth"."uid"()) AND ("rm"."restaurant_id" = "cockpit_hourly_snapshots"."restaurant_id"))))));



CREATE POLICY "cockpit_snap_select_own_restaurant" ON "public"."cockpit_hourly_snapshots" FOR SELECT USING ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."user_id" = "auth"."uid"()) AND ("rm"."restaurant_id" = "cockpit_hourly_snapshots"."restaurant_id"))))));



ALTER TABLE "public"."cockpit_table_performance" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "customers_delete_admin" ON "public"."customers" FOR DELETE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"]));



CREATE POLICY "customers_insert_roles" ON "public"."customers" FOR INSERT TO "authenticated" WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"]));



CREATE POLICY "customers_modify_own_tenant" ON "public"."customers" TO "authenticated" USING (("restaurant_id" = (("auth"."jwt"() ->> 'restaurant_id'::"text"))::"uuid")) WITH CHECK (("restaurant_id" = (("auth"."jwt"() ->> 'restaurant_id'::"text"))::"uuid"));



CREATE POLICY "customers_select_own_tenant" ON "public"."customers" FOR SELECT TO "authenticated" USING (("restaurant_id" = (("auth"."jwt"() ->> 'restaurant_id'::"text"))::"uuid"));



CREATE POLICY "customers_select_tenant" ON "public"."customers" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "customers_update_roles" ON "public"."customers" FOR UPDATE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"])) WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"]));



ALTER TABLE "public"."day_schedules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "director_notif_insert_on_own_restaurant" ON "public"."director_notifications_log" FOR INSERT WITH CHECK ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "ru"
  WHERE (("ru"."user_id" = "auth"."uid"()) AND ("ru"."restaurant_id" = "director_notifications_log"."restaurant_id"))))));



CREATE POLICY "director_notif_select_own_restaurant" ON "public"."director_notifications_log" FOR SELECT USING ((("auth"."uid"() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "ru"
  WHERE (("ru"."user_id" = "auth"."uid"()) AND ("ru"."restaurant_id" = "director_notifications_log"."restaurant_id"))))));



ALTER TABLE "public"."director_notifications_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."email_campaign_recipients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_campaign_recipients_select_tenant" ON "public"."email_campaign_recipients" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "email_campaign_recipients_write_roles" ON "public"."email_campaign_recipients" TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"])) WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"]));



ALTER TABLE "public"."email_campaigns" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_campaigns_select_tenant" ON "public"."email_campaigns" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "email_campaigns_write_roles" ON "public"."email_campaigns" TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"])) WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text", 'marketing'::"text"]));



ALTER TABLE "public"."interaction_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "interaction_logs_by_restaurant" ON "public"."interaction_logs" USING (("restaurant_id" = "public"."current_restaurant_id"()));



CREATE POLICY "interaction_logs_insert_with_restaurant" ON "public"."interaction_logs" FOR INSERT WITH CHECK ((("restaurant_id" IS NULL) OR ("restaurant_id" = "public"."current_restaurant_id"())));



CREATE POLICY "invites_mutate_admin_roles" ON "public"."restaurant_member_invites" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "restaurant_member_invites"."restaurant_id") AND ("rm"."auth_user_id" = "auth"."uid"()) AND ("lower"(COALESCE("rm"."role", ''::"text")) = ANY (ARRAY['owner'::"text", 'director'::"text", 'manager'::"text", 'admin'::"text"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "restaurant_member_invites"."restaurant_id") AND ("rm"."auth_user_id" = "auth"."uid"()) AND ("lower"(COALESCE("rm"."role", ''::"text")) = ANY (ARRAY['owner'::"text", 'director'::"text", 'manager'::"text", 'admin'::"text"]))))));



CREATE POLICY "invites_select_same_restaurant" ON "public"."restaurant_member_invites" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "restaurant_member_invites"."restaurant_id") AND ("rm"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can insert shift_briefings" ON "public"."shift_briefings" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_briefings"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can insert shift_debriefs" ON "public"."shift_debriefs" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_debriefs"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can read own restaurants" ON "public"."restaurants" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "restaurants"."id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can read restaurants" ON "public"."restaurants" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "restaurants"."id") AND ("rm"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can read shift_briefings" ON "public"."shift_briefings" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_briefings"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can read shift_debriefs" ON "public"."shift_debriefs" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_debriefs"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can update shift_briefings" ON "public"."shift_briefings" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_briefings"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_briefings"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members can update shift_debriefs" ON "public"."shift_debriefs" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_debriefs"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "shift_debriefs"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "members read settings" ON "public"."restaurant_settings" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "restaurant_settings"."restaurant_id") AND ("m"."user_id" = "auth"."uid"())))));



CREATE POLICY "messages_delete_admin" ON "public"."messages_whatsapp" FOR DELETE TO "authenticated" USING ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"()));



CREATE POLICY "messages_insert_member" ON "public"."messages_whatsapp" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "messages_select_member" ON "public"."messages_whatsapp" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "messages_update_admin" ON "public"."messages_whatsapp" FOR UPDATE TO "authenticated" USING ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"())) WITH CHECK ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"()));



ALTER TABLE "public"."messages_whatsapp" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "messages_whatsapp_member_rw" ON "public"."messages_whatsapp" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "messages_whatsapp"."restaurant_id") AND (("rm"."auth_user_id" = "auth"."uid"()) OR ("rm"."user_id" = "auth"."uid"())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "messages_whatsapp"."restaurant_id") AND (("rm"."auth_user_id" = "auth"."uid"()) OR ("rm"."user_id" = "auth"."uid"()))))));



ALTER TABLE "public"."notification_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ops_audio_jobs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_audio_jobs_select" ON "public"."ops_audio_jobs" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_audio_jobs_write" ON "public"."ops_audio_jobs" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_departments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_departments_select" ON "public"."ops_departments" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_departments_write" ON "public"."ops_departments" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_memory_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_memory_items_insert" ON "public"."ops_memory_items" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_memory_items_select" ON "public"."ops_memory_items" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_memory_items_select_members" ON "public"."ops_memory_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "ops_memory_items"."restaurant_id") AND ("rm"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "ops_memory_items_update" ON "public"."ops_memory_items" FOR UPDATE TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_memory_jobs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_memory_jobs_insert" ON "public"."ops_memory_jobs" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_memory_jobs_select" ON "public"."ops_memory_jobs" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_memory_jobs_update" ON "public"."ops_memory_jobs" FOR UPDATE TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_memory_rollups" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_memory_rollups_select" ON "public"."ops_memory_rollups" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_memory_rollups_select_members" ON "public"."ops_memory_rollups" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "rm"
  WHERE (("rm"."restaurant_id" = "ops_memory_rollups"."restaurant_id") AND ("rm"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "ops_memory_rollups_write" ON "public"."ops_memory_rollups" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_role_area_rules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_role_area_rules_select" ON "public"."ops_role_area_rules" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_role_area_rules_write" ON "public"."ops_role_area_rules" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_roles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_roles_select" ON "public"."ops_roles" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_roles_write" ON "public"."ops_roles" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_service_order_deliveries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_service_order_deliveries_select" ON "public"."ops_service_order_deliveries" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_service_order_deliveries_write" ON "public"."ops_service_order_deliveries" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."ops_service_orders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ops_service_orders_select" ON "public"."ops_service_orders" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "ops_service_orders_write" ON "public"."ops_service_orders" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."playbook_rules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "playbook_rules_select" ON "public"."playbook_rules" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "playbook_rules_write" ON "public"."playbook_rules" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."pos_table_state" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "pos_table_state_select_authenticated" ON "public"."pos_table_state" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "public can read enabled restaurants" ON "public"."restaurants" FOR SELECT USING (("public_enabled" = true));



ALTER TABLE "public"."reservations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reservations_by_restaurant" ON "public"."reservations" USING (("restaurant_id" = ((("current_setting"('request.jwt.claims'::"text", true))::json ->> 'restaurant_id'::"text"))::"uuid"));



CREATE POLICY "reservations_delete_admin" ON "public"."reservations" FOR DELETE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"]));



CREATE POLICY "reservations_delete_members" ON "public"."reservations" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "reservations"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "reservations_insert_members" ON "public"."reservations" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "reservations"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "reservations_insert_roles" ON "public"."reservations" FOR INSERT TO "authenticated" WITH CHECK (("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"]) AND (("customer_id" IS NULL) OR "public"."customer_belongs_to_restaurant"("customer_id", "restaurant_id"))));



CREATE POLICY "reservations_select_members" ON "public"."reservations" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "reservations"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "reservations_select_tenant" ON "public"."reservations" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "reservations_update_members" ON "public"."reservations" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "reservations"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."restaurant_members" "m"
  WHERE (("m"."restaurant_id" = "reservations"."restaurant_id") AND ("m"."auth_user_id" = "auth"."uid"())))));



CREATE POLICY "reservations_update_roles" ON "public"."reservations" FOR UPDATE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"])) WITH CHECK (("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text", 'manager'::"text"]) AND (("customer_id" IS NULL) OR "public"."customer_belongs_to_restaurant"("customer_id", "restaurant_id"))));



ALTER TABLE "public"."restaurant_ai_config" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."restaurant_areas" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "restaurant_areas_by_restaurant" ON "public"."restaurant_areas" USING (("restaurant_id" = "public"."current_restaurant_id"()));



ALTER TABLE "public"."restaurant_member_invites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."restaurant_members" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."restaurant_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."restaurants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rm_delete_admin" ON "public"."restaurant_members" FOR DELETE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"]));



CREATE POLICY "rm_insert_admin" ON "public"."restaurant_members" FOR INSERT TO "authenticated" WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"]));



CREATE POLICY "rm_select_tenant" ON "public"."restaurant_members" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "rm_update_admin" ON "public"."restaurant_members" FOR UPDATE TO "authenticated" USING ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"])) WITH CHECK ("public"."has_restaurant_role"("restaurant_id", ARRAY['owner'::"text", 'admin'::"text"]));



ALTER TABLE "public"."service_shift_assignments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."service_shift_checkins" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."service_shifts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "service_shifts_select" ON "public"."service_shifts" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "service_shifts_write" ON "public"."service_shifts" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "settings_select_member" ON "public"."restaurant_settings" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "settings_write_admin" ON "public"."restaurant_settings" TO "authenticated" USING ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"())) WITH CHECK ("public"."is_restaurant_admin"("restaurant_id", "auth"."uid"()));



CREATE POLICY "shift_assignments_select" ON "public"."service_shift_assignments" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "shift_assignments_write" ON "public"."service_shift_assignments" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."shift_briefings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "shift_briefings_select" ON "public"."shift_briefings" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "shift_briefings_write" ON "public"."shift_briefings" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "shift_checkins_select" ON "public"."service_shift_checkins" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "shift_checkins_write" ON "public"."service_shift_checkins" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."shift_debriefs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "shift_debriefs_select" ON "public"."shift_debriefs" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "shift_debriefs_write" ON "public"."shift_debriefs" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."staff_absences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_absences_select" ON "public"."staff_absences" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "staff_absences_write" ON "public"."staff_absences" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."staff_people" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_people_select" ON "public"."staff_people" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id"));



CREATE POLICY "staff_people_write" ON "public"."staff_people" TO "authenticated" USING ("public"."is_restaurant_member"("restaurant_id")) WITH CHECK ("public"."is_restaurant_member"("restaurant_id"));



ALTER TABLE "public"."table_layouts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "table_occupancy_by_restaurant" ON "public"."table_occupancy" USING (("restaurant_id" = "public"."current_restaurant_id"()));



ALTER TABLE "public"."table_positions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."telegram_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."telegram_users" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."time_slots" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "time_slots_by_restaurant" ON "public"."time_slots" USING (("restaurant_id" = "public"."current_restaurant_id"()));



ALTER TABLE "public"."user_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "users can manage own settings" ON "public"."user_settings" USING (("auth_user_id" = "auth"."uid"())) WITH CHECK (("auth_user_id" = "auth"."uid"()));



CREATE POLICY "users can read own memberships" ON "public"."restaurant_members" FOR SELECT TO "authenticated" USING (("auth_user_id" = "auth"."uid"()));



ALTER TABLE "public"."waiting_list" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "waiting_list_by_restaurant" ON "public"."waiting_list" USING (("restaurant_id" = "public"."current_restaurant_id"()));



CREATE POLICY "whatsapp_insert_member" ON "public"."messages_whatsapp" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_restaurant_member_v2"("restaurant_id"));



CREATE POLICY "whatsapp_select_member" ON "public"."messages_whatsapp" FOR SELECT TO "authenticated" USING ("public"."is_restaurant_member_v2"("restaurant_id"));



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."create_default_restaurant_settings"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_default_restaurant_settings"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_default_restaurant_settings"() TO "service_role";



GRANT ALL ON TABLE "public"."restaurants" TO "anon";
GRANT ALL ON TABLE "public"."restaurants" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurants" TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text", "p_timezone" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text", "p_timezone" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text", "p_timezone" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_restaurant_and_assign_owner"("p_name" "text", "p_slug" "text", "p_default_language" "text", "p_timezone" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."current_restaurant_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_restaurant_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_restaurant_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."customer_belongs_to_restaurant"("customer_id" "uuid", "rid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."customer_belongs_to_restaurant"("customer_id" "uuid", "rid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."customer_belongs_to_restaurant"("customer_id" "uuid", "rid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."has_restaurant_role"("rid" "uuid", "roles" "text"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."has_restaurant_role"("rid" "uuid", "roles" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_restaurant_role"("rid" "uuid", "roles" "text"[]) TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_restaurant_admin"("p_restaurant_id" "uuid", "p_uid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_restaurant_admin_v2"("rid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_restaurant_admin_v2"("rid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_restaurant_admin_v2"("rid" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_restaurant_member"("rid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_restaurant_member"("rid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_restaurant_member"("rid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_restaurant_member"("rid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_restaurant_member_v2"("rid" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_restaurant_member_v2"("rid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_restaurant_member_v2"("rid" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."match_ai_docs"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."match_ai_docs"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."match_ai_docs"("query_embedding" "public"."vector", "match_threshold" double precision, "match_count" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_claim_audio_job"("p_restaurant_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_claim_memory_job"("p_restaurant_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text", "p_source_ref" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text", "p_source_ref" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text", "p_source_ref" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_enqueue_memory_job"("p_restaurant_id" "uuid", "p_source_type" "text", "p_source_ref" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_finish_memory_job"("p_job_id" "uuid", "p_status" "text", "p_error" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."ops_memory_items_hardening"() TO "anon";
GRANT ALL ON FUNCTION "public"."ops_memory_items_hardening"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_memory_items_hardening"() TO "service_role";



GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_audio_jobs"("p_minutes" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_audio_jobs"("p_minutes" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_audio_jobs"("p_minutes" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_memory_jobs"("p_stuck_minutes" integer, "p_max" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_memory_jobs"("p_stuck_minutes" integer, "p_max" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."ops_requeue_stuck_memory_jobs"("p_stuck_minutes" integer, "p_max" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."reset_table_occupancy"() TO "anon";
GRANT ALL ON FUNCTION "public"."reset_table_occupancy"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reset_table_occupancy"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_active_restaurant"("p_restaurant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_current_restaurant"("restaurant_id_param" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."set_current_restaurant"("restaurant_id_param" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_current_restaurant"("restaurant_id_param" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_table_events_restaurant_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_table_events_restaurant_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_table_events_restaurant_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."storage_restaurant_id"("p_object_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."storage_restaurant_id"("p_object_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."storage_restaurant_id"("p_object_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_reservation_from_occupancy"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_reservation_from_occupancy"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_reservation_from_occupancy"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_restaurant_members_user_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_restaurant_members_user_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_restaurant_members_user_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."touch_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."touch_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."touch_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."try_uuid"("p_text" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."try_uuid"("p_text" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."try_uuid"("p_text" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_telegram_bots_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_telegram_bots_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_telegram_bots_updated_at"() TO "service_role";



GRANT ALL ON TABLE "public"."admin_notifications" TO "anon";
GRANT ALL ON TABLE "public"."admin_notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_notifications" TO "service_role";



GRANT ALL ON SEQUENCE "public"."admin_notifications_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."admin_notifications_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."admin_notifications_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."ai_action_drafts" TO "anon";
GRANT ALL ON TABLE "public"."ai_action_drafts" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_action_drafts" TO "service_role";



GRANT ALL ON TABLE "public"."ai_alerts_log" TO "anon";
GRANT ALL ON TABLE "public"."ai_alerts_log" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_alerts_log" TO "service_role";



GRANT ALL ON TABLE "public"."ai_docs" TO "anon";
GRANT ALL ON TABLE "public"."ai_docs" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_docs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."ai_docs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."ai_docs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."ai_docs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."ai_embeddings" TO "anon";
GRANT ALL ON TABLE "public"."ai_embeddings" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_embeddings" TO "service_role";



GRANT ALL ON TABLE "public"."ai_retrain_state" TO "anon";
GRANT ALL ON TABLE "public"."ai_retrain_state" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_retrain_state" TO "service_role";



GRANT ALL ON SEQUENCE "public"."ai_retrain_state_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."ai_retrain_state_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."ai_retrain_state_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."analytics_daily_summary" TO "anon";
GRANT ALL ON TABLE "public"."analytics_daily_summary" TO "authenticated";
GRANT ALL ON TABLE "public"."analytics_daily_summary" TO "service_role";



GRANT ALL ON SEQUENCE "public"."analytics_daily_summary_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."analytics_daily_summary_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."analytics_daily_summary_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."analytics_predictions" TO "anon";
GRANT ALL ON TABLE "public"."analytics_predictions" TO "authenticated";
GRANT ALL ON TABLE "public"."analytics_predictions" TO "service_role";



GRANT ALL ON SEQUENCE "public"."analytics_predictions_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."analytics_predictions_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."analytics_predictions_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."analytics_snapshots" TO "anon";
GRANT ALL ON TABLE "public"."analytics_snapshots" TO "authenticated";
GRANT ALL ON TABLE "public"."analytics_snapshots" TO "service_role";



GRANT ALL ON TABLE "public"."cockpit_anomaly_alerts" TO "anon";
GRANT ALL ON TABLE "public"."cockpit_anomaly_alerts" TO "authenticated";
GRANT ALL ON TABLE "public"."cockpit_anomaly_alerts" TO "service_role";



GRANT ALL ON SEQUENCE "public"."cockpit_anomaly_alerts_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."cockpit_anomaly_alerts_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."cockpit_anomaly_alerts_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."cockpit_hourly_snapshots" TO "anon";
GRANT ALL ON TABLE "public"."cockpit_hourly_snapshots" TO "authenticated";
GRANT ALL ON TABLE "public"."cockpit_hourly_snapshots" TO "service_role";



GRANT ALL ON SEQUENCE "public"."cockpit_hourly_snapshots_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."cockpit_hourly_snapshots_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."cockpit_hourly_snapshots_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."cockpit_table_performance" TO "anon";
GRANT ALL ON TABLE "public"."cockpit_table_performance" TO "authenticated";
GRANT ALL ON TABLE "public"."cockpit_table_performance" TO "service_role";



GRANT ALL ON SEQUENCE "public"."cockpit_table_performance_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."cockpit_table_performance_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."cockpit_table_performance_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."customers" TO "anon";
GRANT ALL ON TABLE "public"."customers" TO "authenticated";
GRANT ALL ON TABLE "public"."customers" TO "service_role";



GRANT ALL ON TABLE "public"."day_schedules" TO "anon";
GRANT ALL ON TABLE "public"."day_schedules" TO "authenticated";
GRANT ALL ON TABLE "public"."day_schedules" TO "service_role";



GRANT ALL ON SEQUENCE "public"."day_schedules_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."day_schedules_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."day_schedules_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."director_notifications_log" TO "anon";
GRANT ALL ON TABLE "public"."director_notifications_log" TO "authenticated";
GRANT ALL ON TABLE "public"."director_notifications_log" TO "service_role";



GRANT ALL ON SEQUENCE "public"."director_notifications_log_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."director_notifications_log_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."director_notifications_log_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."email_campaign_recipients" TO "anon";
GRANT ALL ON TABLE "public"."email_campaign_recipients" TO "authenticated";
GRANT ALL ON TABLE "public"."email_campaign_recipients" TO "service_role";



GRANT ALL ON TABLE "public"."email_campaigns" TO "anon";
GRANT ALL ON TABLE "public"."email_campaigns" TO "authenticated";
GRANT ALL ON TABLE "public"."email_campaigns" TO "service_role";



GRANT ALL ON TABLE "public"."interaction_logs" TO "anon";
GRANT ALL ON TABLE "public"."interaction_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."interaction_logs" TO "service_role";



GRANT ALL ON TABLE "public"."menu_items" TO "anon";
GRANT ALL ON TABLE "public"."menu_items" TO "authenticated";
GRANT ALL ON TABLE "public"."menu_items" TO "service_role";



GRANT ALL ON TABLE "public"."messages_whatsapp" TO "anon";
GRANT ALL ON TABLE "public"."messages_whatsapp" TO "authenticated";
GRANT ALL ON TABLE "public"."messages_whatsapp" TO "service_role";



GRANT ALL ON TABLE "public"."notification_logs" TO "anon";
GRANT ALL ON TABLE "public"."notification_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_logs" TO "service_role";



GRANT ALL ON TABLE "public"."ops_audio_jobs" TO "anon";
GRANT ALL ON TABLE "public"."ops_audio_jobs" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_audio_jobs" TO "service_role";



GRANT ALL ON TABLE "public"."ops_departments" TO "anon";
GRANT ALL ON TABLE "public"."ops_departments" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_departments" TO "service_role";



GRANT ALL ON TABLE "public"."ops_memory_items" TO "anon";
GRANT ALL ON TABLE "public"."ops_memory_items" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_memory_items" TO "service_role";



GRANT ALL ON TABLE "public"."ops_memory_jobs" TO "anon";
GRANT ALL ON TABLE "public"."ops_memory_jobs" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_memory_jobs" TO "service_role";



GRANT ALL ON TABLE "public"."ops_memory_rollups" TO "anon";
GRANT ALL ON TABLE "public"."ops_memory_rollups" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_memory_rollups" TO "service_role";



GRANT ALL ON TABLE "public"."ops_role_area_rules" TO "anon";
GRANT ALL ON TABLE "public"."ops_role_area_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_role_area_rules" TO "service_role";



GRANT ALL ON TABLE "public"."ops_roles" TO "anon";
GRANT ALL ON TABLE "public"."ops_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_roles" TO "service_role";



GRANT ALL ON TABLE "public"."ops_service_order_deliveries" TO "anon";
GRANT ALL ON TABLE "public"."ops_service_order_deliveries" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_service_order_deliveries" TO "service_role";



GRANT ALL ON TABLE "public"."ops_service_orders" TO "anon";
GRANT ALL ON TABLE "public"."ops_service_orders" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_service_orders" TO "service_role";



GRANT ALL ON TABLE "public"."service_shift_assignments" TO "anon";
GRANT ALL ON TABLE "public"."service_shift_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."service_shift_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."service_shift_checkins" TO "anon";
GRANT ALL ON TABLE "public"."service_shift_checkins" TO "authenticated";
GRANT ALL ON TABLE "public"."service_shift_checkins" TO "service_role";



GRANT ALL ON TABLE "public"."service_shifts" TO "anon";
GRANT ALL ON TABLE "public"."service_shifts" TO "authenticated";
GRANT ALL ON TABLE "public"."service_shifts" TO "service_role";



GRANT ALL ON TABLE "public"."shift_briefings" TO "anon";
GRANT ALL ON TABLE "public"."shift_briefings" TO "authenticated";
GRANT ALL ON TABLE "public"."shift_briefings" TO "service_role";



GRANT ALL ON TABLE "public"."shift_debriefs" TO "anon";
GRANT ALL ON TABLE "public"."shift_debriefs" TO "authenticated";
GRANT ALL ON TABLE "public"."shift_debriefs" TO "service_role";



GRANT ALL ON TABLE "public"."ops_shift_summary" TO "anon";
GRANT ALL ON TABLE "public"."ops_shift_summary" TO "authenticated";
GRANT ALL ON TABLE "public"."ops_shift_summary" TO "service_role";



GRANT ALL ON TABLE "public"."playbook_rules" TO "anon";
GRANT ALL ON TABLE "public"."playbook_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."playbook_rules" TO "service_role";



GRANT ALL ON TABLE "public"."pos_table_state" TO "anon";
GRANT ALL ON TABLE "public"."pos_table_state" TO "authenticated";
GRANT ALL ON TABLE "public"."pos_table_state" TO "service_role";



GRANT ALL ON TABLE "public"."reservations" TO "anon";
GRANT ALL ON TABLE "public"."reservations" TO "authenticated";
GRANT ALL ON TABLE "public"."reservations" TO "service_role";



GRANT ALL ON TABLE "public"."reservations_effective" TO "anon";
GRANT ALL ON TABLE "public"."reservations_effective" TO "authenticated";
GRANT ALL ON TABLE "public"."reservations_effective" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_ai_config" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_ai_config" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_ai_config" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_areas" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_areas" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_areas" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_closures" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_closures" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_closures" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_hours" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_hours" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_hours" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_member_invites" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_member_invites" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_member_invites" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_members" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_members" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_members" TO "service_role";



GRANT ALL ON TABLE "public"."restaurant_settings" TO "anon";
GRANT ALL ON TABLE "public"."restaurant_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."restaurant_settings" TO "service_role";



GRANT ALL ON SEQUENCE "public"."restaurant_settings_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."restaurant_settings_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."restaurant_settings_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."retraining_jobs" TO "anon";
GRANT ALL ON TABLE "public"."retraining_jobs" TO "authenticated";
GRANT ALL ON TABLE "public"."retraining_jobs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."retraining_jobs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."retraining_jobs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."retraining_jobs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."staff_absences" TO "anon";
GRANT ALL ON TABLE "public"."staff_absences" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_absences" TO "service_role";



GRANT ALL ON TABLE "public"."staff_allocation" TO "anon";
GRANT ALL ON TABLE "public"."staff_allocation" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_allocation" TO "service_role";



GRANT ALL ON TABLE "public"."staff_people" TO "anon";
GRANT ALL ON TABLE "public"."staff_people" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_people" TO "service_role";



GRANT ALL ON TABLE "public"."table_events" TO "anon";
GRANT ALL ON TABLE "public"."table_events" TO "authenticated";
GRANT ALL ON TABLE "public"."table_events" TO "service_role";



GRANT ALL ON TABLE "public"."table_events_orphans" TO "anon";
GRANT ALL ON TABLE "public"."table_events_orphans" TO "authenticated";
GRANT ALL ON TABLE "public"."table_events_orphans" TO "service_role";



GRANT ALL ON TABLE "public"."table_layouts" TO "anon";
GRANT ALL ON TABLE "public"."table_layouts" TO "authenticated";
GRANT ALL ON TABLE "public"."table_layouts" TO "service_role";



GRANT ALL ON TABLE "public"."table_occupancy" TO "anon";
GRANT ALL ON TABLE "public"."table_occupancy" TO "authenticated";
GRANT ALL ON TABLE "public"."table_occupancy" TO "service_role";



GRANT ALL ON TABLE "public"."table_performance" TO "anon";
GRANT ALL ON TABLE "public"."table_performance" TO "authenticated";
GRANT ALL ON TABLE "public"."table_performance" TO "service_role";



GRANT ALL ON TABLE "public"."table_positions" TO "anon";
GRANT ALL ON TABLE "public"."table_positions" TO "authenticated";
GRANT ALL ON TABLE "public"."table_positions" TO "service_role";



GRANT ALL ON TABLE "public"."telegram_logs" TO "anon";
GRANT ALL ON TABLE "public"."telegram_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."telegram_logs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."telegram_logs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."telegram_logs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."telegram_logs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."telegram_users" TO "anon";
GRANT ALL ON TABLE "public"."telegram_users" TO "authenticated";
GRANT ALL ON TABLE "public"."telegram_users" TO "service_role";



GRANT ALL ON TABLE "public"."telegram_webhook_logs" TO "anon";
GRANT ALL ON TABLE "public"."telegram_webhook_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."telegram_webhook_logs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."telegram_webhook_logs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."telegram_webhook_logs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."telegram_webhook_logs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."time_slots" TO "anon";
GRANT ALL ON TABLE "public"."time_slots" TO "authenticated";
GRANT ALL ON TABLE "public"."time_slots" TO "service_role";



GRANT ALL ON TABLE "public"."user_settings" TO "anon";
GRANT ALL ON TABLE "public"."user_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."user_settings" TO "service_role";



GRANT ALL ON TABLE "public"."waiting_list" TO "anon";
GRANT ALL ON TABLE "public"."waiting_list" TO "authenticated";
GRANT ALL ON TABLE "public"."waiting_list" TO "service_role";



GRANT ALL ON TABLE "public"."weather_integration" TO "anon";
GRANT ALL ON TABLE "public"."weather_integration" TO "authenticated";
GRANT ALL ON TABLE "public"."weather_integration" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







