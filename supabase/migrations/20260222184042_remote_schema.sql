create extension if not exists "pg_cron" with schema "pg_catalog";

drop extension if exists "pg_net";

create extension if not exists "pg_trgm" with schema "public";

create extension if not exists "vector" with schema "public";

create sequence "public"."admin_notifications_id_seq";

create sequence "public"."ai_docs_id_seq";

create sequence "public"."analytics_predictions_id_seq";

create sequence "public"."cockpit_anomaly_alerts_id_seq";

create sequence "public"."cockpit_hourly_snapshots_id_seq";

create sequence "public"."cockpit_table_performance_id_seq";

create sequence "public"."director_notifications_log_id_seq";

create sequence "public"."retraining_jobs_id_seq";

create sequence "public"."telegram_logs_id_seq";

create sequence "public"."telegram_webhook_logs_id_seq";

drop trigger if exists "trg_user_settings_autofill" on "public"."user_settings";

drop policy "an_select_member" on "public"."admin_notifications";

drop policy "an_write_member" on "public"."admin_notifications";

drop policy "il_select_member" on "public"."interaction_logs";

drop policy "il_write_member" on "public"."interaction_logs";

drop policy "mw_select_member" on "public"."messages_whatsapp";

drop policy "mw_write_member" on "public"."messages_whatsapp";

drop policy "profiles_select_own" on "public"."profiles";

drop policy "profiles_update_own" on "public"."profiles";

drop policy "profiles_upsert_own" on "public"."profiles";

drop policy "ra_select_member" on "public"."restaurant_areas";

drop policy "rc_select_member" on "public"."restaurant_closures";

drop policy "rc_write_member" on "public"."restaurant_closures";

drop policy "rmi_select_member" on "public"."restaurant_member_invites";

drop policy "rmi_write_member" on "public"."restaurant_member_invites";

drop policy "rs_select_member" on "public"."restaurant_settings";

drop policy "rs_write_member" on "public"."restaurant_settings";

drop policy "rt_select_member" on "public"."restaurant_tables";

drop policy "tl_select_member" on "public"."table_layouts";

drop policy "tl_write_member" on "public"."table_layouts";

drop policy "to_select_member" on "public"."table_occupancy";

drop policy "to_write_member" on "public"."table_occupancy";

drop policy "tb_select_member" on "public"."telegram_bots";

drop policy "tb_write_member" on "public"."telegram_bots";

drop policy "twl_select_member" on "public"."telegram_webhook_logs";

drop policy "ts_select_member" on "public"."time_slots";

drop policy "ts_write_member" on "public"."time_slots";

drop policy "us_delete_own" on "public"."user_settings";

drop policy "us_insert_own" on "public"."user_settings";

drop policy "us_select_own" on "public"."user_settings";

drop policy "us_update_own" on "public"."user_settings";

drop policy "waiting_list_select_member" on "public"."waiting_list";

drop policy "waiting_list_write_member" on "public"."waiting_list";

drop policy "customers_select_tenant" on "public"."customers";

drop policy "email_campaign_recipients_select_tenant" on "public"."email_campaign_recipients";

drop policy "email_campaigns_select_tenant" on "public"."email_campaigns";

drop policy "event_types_member_all" on "public"."event_types";

drop policy "ops_audio_jobs_select" on "public"."ops_audio_jobs";

drop policy "ops_audio_jobs_write" on "public"."ops_audio_jobs";

drop policy "ops_director_notifications_read" on "public"."ops_director_notifications";

drop policy "ops_memory_items_insert" on "public"."ops_memory_items";

drop policy "ops_memory_items_select" on "public"."ops_memory_items";

drop policy "ops_memory_items_update" on "public"."ops_memory_items";

drop policy "ops_memory_jobs_insert" on "public"."ops_memory_jobs";

drop policy "ops_memory_jobs_select" on "public"."ops_memory_jobs";

drop policy "ops_memory_jobs_update" on "public"."ops_memory_jobs";

drop policy "ops_memory_rollups_select" on "public"."ops_memory_rollups";

drop policy "ops_memory_rollups_write" on "public"."ops_memory_rollups";

drop policy "reservations_select_tenant" on "public"."reservations";

drop policy "rm_select_tenant" on "public"."restaurant_members";

drop policy "staff_day_presets_select" on "public"."staff_day_presets";

drop policy "staff_day_presets_write" on "public"."staff_day_presets";

revoke delete on table "public"."profiles" from "anon";

revoke insert on table "public"."profiles" from "anon";

revoke references on table "public"."profiles" from "anon";

revoke select on table "public"."profiles" from "anon";

revoke trigger on table "public"."profiles" from "anon";

revoke truncate on table "public"."profiles" from "anon";

revoke update on table "public"."profiles" from "anon";

revoke delete on table "public"."profiles" from "authenticated";

revoke insert on table "public"."profiles" from "authenticated";

revoke references on table "public"."profiles" from "authenticated";

revoke select on table "public"."profiles" from "authenticated";

revoke trigger on table "public"."profiles" from "authenticated";

revoke truncate on table "public"."profiles" from "authenticated";

revoke update on table "public"."profiles" from "authenticated";

revoke delete on table "public"."profiles" from "service_role";

revoke insert on table "public"."profiles" from "service_role";

revoke references on table "public"."profiles" from "service_role";

revoke select on table "public"."profiles" from "service_role";

revoke trigger on table "public"."profiles" from "service_role";

revoke truncate on table "public"."profiles" from "service_role";

revoke update on table "public"."profiles" from "service_role";

revoke delete on table "public"."restaurant_tables" from "anon";

revoke insert on table "public"."restaurant_tables" from "anon";

revoke references on table "public"."restaurant_tables" from "anon";

revoke select on table "public"."restaurant_tables" from "anon";

revoke trigger on table "public"."restaurant_tables" from "anon";

revoke truncate on table "public"."restaurant_tables" from "anon";

revoke update on table "public"."restaurant_tables" from "anon";

revoke delete on table "public"."restaurant_tables" from "authenticated";

revoke insert on table "public"."restaurant_tables" from "authenticated";

revoke references on table "public"."restaurant_tables" from "authenticated";

revoke select on table "public"."restaurant_tables" from "authenticated";

revoke trigger on table "public"."restaurant_tables" from "authenticated";

revoke truncate on table "public"."restaurant_tables" from "authenticated";

revoke update on table "public"."restaurant_tables" from "authenticated";

revoke delete on table "public"."restaurant_tables" from "service_role";

revoke insert on table "public"."restaurant_tables" from "service_role";

revoke references on table "public"."restaurant_tables" from "service_role";

revoke select on table "public"."restaurant_tables" from "service_role";

revoke trigger on table "public"."restaurant_tables" from "service_role";

revoke truncate on table "public"."restaurant_tables" from "service_role";

revoke update on table "public"."restaurant_tables" from "service_role";

revoke delete on table "public"."staff_assignments" from "anon";

revoke insert on table "public"."staff_assignments" from "anon";

revoke references on table "public"."staff_assignments" from "anon";

revoke select on table "public"."staff_assignments" from "anon";

revoke trigger on table "public"."staff_assignments" from "anon";

revoke truncate on table "public"."staff_assignments" from "anon";

revoke update on table "public"."staff_assignments" from "anon";

revoke delete on table "public"."staff_assignments" from "authenticated";

revoke insert on table "public"."staff_assignments" from "authenticated";

revoke references on table "public"."staff_assignments" from "authenticated";

revoke select on table "public"."staff_assignments" from "authenticated";

revoke trigger on table "public"."staff_assignments" from "authenticated";

revoke truncate on table "public"."staff_assignments" from "authenticated";

revoke update on table "public"."staff_assignments" from "authenticated";

revoke delete on table "public"."staff_assignments" from "service_role";

revoke insert on table "public"."staff_assignments" from "service_role";

revoke references on table "public"."staff_assignments" from "service_role";

revoke select on table "public"."staff_assignments" from "service_role";

revoke trigger on table "public"."staff_assignments" from "service_role";

revoke truncate on table "public"."staff_assignments" from "service_role";

revoke update on table "public"."staff_assignments" from "service_role";

revoke delete on table "public"."staff_audit_logs" from "anon";

revoke insert on table "public"."staff_audit_logs" from "anon";

revoke references on table "public"."staff_audit_logs" from "anon";

revoke select on table "public"."staff_audit_logs" from "anon";

revoke trigger on table "public"."staff_audit_logs" from "anon";

revoke truncate on table "public"."staff_audit_logs" from "anon";

revoke update on table "public"."staff_audit_logs" from "anon";

revoke delete on table "public"."staff_audit_logs" from "authenticated";

revoke insert on table "public"."staff_audit_logs" from "authenticated";

revoke references on table "public"."staff_audit_logs" from "authenticated";

revoke select on table "public"."staff_audit_logs" from "authenticated";

revoke trigger on table "public"."staff_audit_logs" from "authenticated";

revoke truncate on table "public"."staff_audit_logs" from "authenticated";

revoke update on table "public"."staff_audit_logs" from "authenticated";

revoke delete on table "public"."staff_audit_logs" from "service_role";

revoke insert on table "public"."staff_audit_logs" from "service_role";

revoke references on table "public"."staff_audit_logs" from "service_role";

revoke select on table "public"."staff_audit_logs" from "service_role";

revoke trigger on table "public"."staff_audit_logs" from "service_role";

revoke truncate on table "public"."staff_audit_logs" from "service_role";

revoke update on table "public"."staff_audit_logs" from "service_role";

revoke delete on table "public"."staff_members" from "anon";

revoke insert on table "public"."staff_members" from "anon";

revoke references on table "public"."staff_members" from "anon";

revoke select on table "public"."staff_members" from "anon";

revoke trigger on table "public"."staff_members" from "anon";

revoke truncate on table "public"."staff_members" from "anon";

revoke update on table "public"."staff_members" from "anon";

revoke delete on table "public"."staff_members" from "authenticated";

revoke insert on table "public"."staff_members" from "authenticated";

revoke references on table "public"."staff_members" from "authenticated";

revoke select on table "public"."staff_members" from "authenticated";

revoke trigger on table "public"."staff_members" from "authenticated";

revoke truncate on table "public"."staff_members" from "authenticated";

revoke update on table "public"."staff_members" from "authenticated";

revoke delete on table "public"."staff_members" from "service_role";

revoke insert on table "public"."staff_members" from "service_role";

revoke references on table "public"."staff_members" from "service_role";

revoke select on table "public"."staff_members" from "service_role";

revoke trigger on table "public"."staff_members" from "service_role";

revoke truncate on table "public"."staff_members" from "service_role";

revoke update on table "public"."staff_members" from "service_role";

revoke delete on table "public"."staff_roles" from "anon";

revoke insert on table "public"."staff_roles" from "anon";

revoke references on table "public"."staff_roles" from "anon";

revoke select on table "public"."staff_roles" from "anon";

revoke trigger on table "public"."staff_roles" from "anon";

revoke truncate on table "public"."staff_roles" from "anon";

revoke update on table "public"."staff_roles" from "anon";

revoke delete on table "public"."staff_roles" from "authenticated";

revoke insert on table "public"."staff_roles" from "authenticated";

revoke references on table "public"."staff_roles" from "authenticated";

revoke select on table "public"."staff_roles" from "authenticated";

revoke trigger on table "public"."staff_roles" from "authenticated";

revoke truncate on table "public"."staff_roles" from "authenticated";

revoke update on table "public"."staff_roles" from "authenticated";

revoke delete on table "public"."staff_roles" from "service_role";

revoke insert on table "public"."staff_roles" from "service_role";

revoke references on table "public"."staff_roles" from "service_role";

revoke select on table "public"."staff_roles" from "service_role";

revoke trigger on table "public"."staff_roles" from "service_role";

revoke truncate on table "public"."staff_roles" from "service_role";

revoke update on table "public"."staff_roles" from "service_role";

revoke delete on table "public"."telegram_bots" from "anon";

revoke insert on table "public"."telegram_bots" from "anon";

revoke references on table "public"."telegram_bots" from "anon";

revoke select on table "public"."telegram_bots" from "anon";

revoke trigger on table "public"."telegram_bots" from "anon";

revoke truncate on table "public"."telegram_bots" from "anon";

revoke update on table "public"."telegram_bots" from "anon";

revoke delete on table "public"."telegram_bots" from "authenticated";

revoke insert on table "public"."telegram_bots" from "authenticated";

revoke references on table "public"."telegram_bots" from "authenticated";

revoke select on table "public"."telegram_bots" from "authenticated";

revoke trigger on table "public"."telegram_bots" from "authenticated";

revoke truncate on table "public"."telegram_bots" from "authenticated";

revoke update on table "public"."telegram_bots" from "authenticated";

revoke delete on table "public"."telegram_bots" from "service_role";

revoke insert on table "public"."telegram_bots" from "service_role";

revoke references on table "public"."telegram_bots" from "service_role";

revoke select on table "public"."telegram_bots" from "service_role";

revoke trigger on table "public"."telegram_bots" from "service_role";

revoke truncate on table "public"."telegram_bots" from "service_role";

revoke update on table "public"."telegram_bots" from "service_role";

alter table "public"."admin_notifications" drop constraint "admin_notifications_level_check";

alter table "public"."admin_notifications" drop constraint "admin_notifications_restaurant_id_fkey";

alter table "public"."interaction_logs" drop constraint "interaction_logs_restaurant_id_fkey";

alter table "public"."restaurant_areas" drop constraint "restaurant_areas_restaurant_id_fkey";

alter table "public"."restaurant_tables" drop constraint "restaurant_tables_area_id_fkey";

alter table "public"."restaurant_tables" drop constraint "restaurant_tables_restaurant_id_fkey";

alter table "public"."staff_assignments" drop constraint "staff_assignments_restaurant_id_fkey";

alter table "public"."staff_assignments" drop constraint "staff_assignments_role_id_fkey";

alter table "public"."staff_assignments" drop constraint "staff_assignments_staff_id_fkey";

alter table "public"."staff_audit_logs" drop constraint "staff_audit_logs_restaurant_id_fkey";

alter table "public"."staff_members" drop constraint "staff_members_restaurant_id_fkey";

alter table "public"."staff_roles" drop constraint "staff_roles_restaurant_id_fkey";

alter table "public"."table_events" drop constraint "table_events_area_id_fkey";

alter table "public"."table_events" drop constraint "table_events_restaurant_id_fkey";

alter table "public"."table_layouts" drop constraint "table_layouts_area_id_fkey";

alter table "public"."table_layouts" drop constraint "table_layouts_restaurant_id_fkey";

alter table "public"."telegram_bots" drop constraint "telegram_bots_restaurant_id_fkey";

alter table "public"."telegram_webhook_logs" drop constraint "telegram_webhook_logs_restaurant_id_fkey";

alter table "public"."time_slots" drop constraint "time_slots_restaurant_id_fkey";

alter table "public"."user_settings" drop constraint "user_settings_restaurant_id_fkey";

alter table "public"."waiting_list" drop constraint "waiting_list_area_id_fkey";

alter table "public"."waiting_list" drop constraint "waiting_list_pax_check";

alter table "public"."waiting_list" drop constraint "waiting_list_restaurant_id_fkey";

alter table "public"."waiting_list" drop constraint "waiting_list_status_check";

alter table "public"."event_inquiries" drop constraint "event_inquiries_status_check";

alter table "public"."messages_whatsapp" drop constraint "messages_whatsapp_status_check";

alter table "public"."notification_logs" drop constraint "notification_logs_status_check";

alter table "public"."ops_director_cards" drop constraint "ops_director_cards_status_check";

alter table "public"."table_events" drop constraint "table_events_table_id_fkey";

drop function if exists "public"."user_settings_autofill"();

drop function if exists "public"."ops_claim_audio_job"(p_restaurant_id uuid);

alter table "public"."profiles" drop constraint "profiles_pkey";

alter table "public"."restaurant_tables" drop constraint "restaurant_tables_pkey";

alter table "public"."staff_assignments" drop constraint "staff_assignments_pkey";

alter table "public"."staff_audit_logs" drop constraint "staff_audit_logs_pkey";

alter table "public"."staff_members" drop constraint "staff_members_pkey";

alter table "public"."staff_roles" drop constraint "staff_roles_pkey";

alter table "public"."telegram_bots" drop constraint "telegram_bots_pkey";

alter table "public"."restaurant_settings" drop constraint "restaurant_settings_pkey";

alter table "public"."user_settings" drop constraint "user_settings_pkey";

drop index if exists "public"."admin_notifications_restaurant_id_idx";

drop index if exists "public"."interaction_logs_restaurant_id_idx";

drop index if exists "public"."messages_whatsapp_restaurant_id_idx";

drop index if exists "public"."notification_logs_restaurant_id_idx";

drop index if exists "public"."notification_logs_status_idx";

drop index if exists "public"."profiles_pkey";

drop index if exists "public"."reservations_date_time_idx";

drop index if exists "public"."reservations_restaurant_id_idx";

drop index if exists "public"."restaurant_areas_restaurant_id_idx";

drop index if exists "public"."restaurant_closures_restaurant_id_idx";

drop index if exists "public"."restaurant_member_invites_token_idx";

drop index if exists "public"."restaurant_members_auth_user_id_idx";

drop index if exists "public"."restaurant_members_restaurant_id_idx";

drop index if exists "public"."restaurant_members_unique_idx";

drop index if exists "public"."restaurant_members_user_id_idx";

drop index if exists "public"."restaurant_tables_area_id_idx";

drop index if exists "public"."restaurant_tables_pkey";

drop index if exists "public"."restaurant_tables_restaurant_id_idx";

drop index if exists "public"."restaurant_tables_unique_number_per_restaurant_idx";

drop index if exists "public"."service_shifts_restaurant_id_idx";

drop index if exists "public"."staff_assignments_pkey";

drop index if exists "public"."staff_assignments_restaurant_id_idx";

drop index if exists "public"."staff_audit_logs_pkey";

drop index if exists "public"."staff_audit_logs_restaurant_id_idx";

drop index if exists "public"."staff_members_pkey";

drop index if exists "public"."staff_members_restaurant_id_idx";

drop index if exists "public"."staff_roles_pkey";

drop index if exists "public"."staff_roles_restaurant_id_idx";

drop index if exists "public"."table_events_restaurant_id_idx";

drop index if exists "public"."table_events_table_id_idx";

drop index if exists "public"."table_layouts_restaurant_id_idx";

drop index if exists "public"."table_occupancy_restaurant_id_idx";

drop index if exists "public"."table_occupancy_status_idx";

drop index if exists "public"."table_occupancy_unique_table_idx";

drop index if exists "public"."telegram_bots_pkey";

drop index if exists "public"."telegram_bots_restaurant_id_idx";

drop index if exists "public"."telegram_webhook_logs_restaurant_id_idx";

drop index if exists "public"."time_slots_restaurant_id_idx";

drop index if exists "public"."user_settings_active_restaurant_id_idx";

drop index if exists "public"."waiting_list_restaurant_date_idx";

drop index if exists "public"."waiting_list_restaurant_status_idx";

drop index if exists "public"."customers_restaurant_email_uidx";

drop index if exists "public"."restaurant_member_invites_restaurant_id_idx";

drop index if exists "public"."restaurant_settings_pkey";

drop index if exists "public"."user_settings_pkey";

drop table "public"."profiles";

drop table "public"."restaurant_tables";

drop table "public"."staff_assignments";

drop table "public"."staff_audit_logs";

drop table "public"."staff_members";

drop table "public"."staff_roles";

drop table "public"."telegram_bots";


  create table "public"."ai_action_drafts" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "user_id" uuid,
    "action_type" text not null,
    "payload" jsonb not null,
    "status" text default 'pending'::text,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."ai_alerts_log" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "alert_type" text not null,
    "reservation_id" uuid,
    "table_id" uuid,
    "severity" text,
    "message" text,
    "action_taken" text,
    "outcome" text,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."ai_docs" (
    "id" bigint not null default nextval('public.ai_docs_id_seq'::regclass),
    "title" text,
    "section" text,
    "content" text not null,
    "tags" text[],
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now(),
    "restaurant_id" uuid,
    "meta" jsonb not null default '{}'::jsonb,
    "version" integer not null default 1,
    "is_active" boolean not null default true,
    "content_hash" text
      );


alter table "public"."ai_docs" enable row level security;


  create table "public"."ai_embeddings" (
    "id" uuid not null default gen_random_uuid(),
    "doc_id" bigint,
    "content" text not null,
    "created_at" timestamp with time zone default now(),
    "embedding" public.vector(3072),
    "restaurant_id" uuid
      );


alter table "public"."ai_embeddings" enable row level security;


  create table "public"."ai_retrain_state" (
    "id" bigint generated always as identity not null,
    "last_log_id" bigint default 0,
    "updated_at" timestamp with time zone default now()
      );



  create table "public"."analytics_daily_summary" (
    "id" bigint generated always as identity not null,
    "date" date not null,
    "total_reservations" integer default 0,
    "total_guests" integer default 0,
    "total_adults" integer default 0,
    "total_children" integer default 0,
    "area_ristorante" integer default 0,
    "area_fronte_bar" integer default 0,
    "area_bimbi" integer default 0,
    "area_piazzetta" integer default 0,
    "area_chiosco" integer default 0,
    "area_bouvette" integer default 0,
    "peak_hour" text,
    "peak_guests" integer default 0,
    "avg_duration_minutes" integer default 0,
    "rotation_index" numeric default 0,
    "created_at" timestamp without time zone default now(),
    "areas" jsonb,
    "restaurant_id" uuid
      );


alter table "public"."analytics_daily_summary" enable row level security;


  create table "public"."analytics_predictions" (
    "id" bigint not null default nextval('public.analytics_predictions_id_seq'::regclass),
    "restaurant_id" uuid not null,
    "prediction_date" date not null,
    "predicted_occupancy_by_hour" jsonb,
    "predicted_pax_by_hour" jsonb,
    "confidence_score" numeric(3,2),
    "anomaly_risk_score" numeric(3,2),
    "recommendations" text[],
    "critical_hours" integer[],
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
      );


alter table "public"."analytics_predictions" enable row level security;


  create table "public"."analytics_snapshots" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "timestamp" timestamp with time zone default now(),
    "hour_of_day" integer,
    "occupancy_percentage" numeric,
    "avg_table_occupied_minutes" numeric,
    "total_pax_in_house" integer,
    "turnover_count" integer,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."cockpit_anomaly_alerts" (
    "id" bigint not null default nextval('public.cockpit_anomaly_alerts_id_seq'::regclass),
    "restaurant_id" uuid not null,
    "alert_type" text not null,
    "severity" text not null,
    "table_id" uuid,
    "reservation_id" uuid,
    "detected_at" timestamp with time zone default now(),
    "acknowledged_at" timestamp with time zone,
    "acknowledged_by" uuid,
    "resolved_at" timestamp with time zone,
    "description" text,
    "suggested_action" text,
    "created_at" timestamp with time zone default now()
      );


alter table "public"."cockpit_anomaly_alerts" enable row level security;


  create table "public"."cockpit_hourly_snapshots" (
    "id" bigint not null default nextval('public.cockpit_hourly_snapshots_id_seq'::regclass),
    "restaurant_id" uuid not null,
    "snapshot_date" date not null,
    "snapshot_hour" integer not null,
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
    "created_at" timestamp with time zone default now()
      );


alter table "public"."cockpit_hourly_snapshots" enable row level security;


  create table "public"."cockpit_table_performance" (
    "id" bigint not null default nextval('public.cockpit_table_performance_id_seq'::regclass),
    "restaurant_id" uuid not null,
    "table_id" uuid not null,
    "table_number" character varying(50),
    "area_name" character varying(255),
    "occupancy_count" integer,
    "total_time_occupied" integer,
    "avg_time_occupied" integer,
    "last_occupancy_duration" integer,
    "avg_orders_per_seating" integer,
    "avg_order_value" numeric,
    "turnover_count" integer,
    "is_slow" boolean default false,
    "is_blocked" boolean default false,
    "last_issue" text,
    "updated_at" timestamp with time zone default now()
      );


alter table "public"."cockpit_table_performance" enable row level security;


  create table "public"."day_schedules" (
    "id" bigint generated always as identity not null,
    "day_of_week" text not null,
    "is_closed" boolean default false,
    "opening_time" time without time zone,
    "closing_time" time without time zone,
    "created_at" timestamp without time zone default now(),
    "updated_at" timestamp without time zone default now()
      );


alter table "public"."day_schedules" enable row level security;


  create table "public"."director_notifications_log" (
    "id" bigint not null default nextval('public.director_notifications_log_id_seq'::regclass),
    "restaurant_id" uuid not null,
    "alert_type" text not null,
    "channels_used" jsonb,
    "results" jsonb,
    "timestamp" timestamp with time zone default now(),
    "created_at" timestamp with time zone default now()
      );


alter table "public"."director_notifications_log" enable row level security;


  create table "public"."menu_items" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "name" text not null,
    "category" text,
    "prep_time_minutes" integer,
    "difficulty" text,
    "price" numeric,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."ops_departments" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "name" text not null,
    "color" text,
    "sort_order" smallint not null default 100,
    "is_active" boolean not null default true,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."ops_departments" enable row level security;


  create table "public"."ops_role_area_rules" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "role_id" uuid not null,
    "mode" text not null default 'ANY'::text,
    "allowed_area_ids" uuid[] not null default '{}'::uuid[],
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."ops_role_area_rules" enable row level security;


  create table "public"."ops_roles" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "department_id" uuid,
    "name" text not null,
    "color" text,
    "sort_order" smallint not null default 100,
    "is_active" boolean not null default true,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."ops_roles" enable row level security;


  create table "public"."ops_service_order_deliveries" (
    "id" uuid not null default gen_random_uuid(),
    "order_id" uuid not null,
    "restaurant_id" uuid not null,
    "staff_id" uuid,
    "phone" text,
    "status" text not null default 'draft'::text,
    "opened_at" timestamp with time zone,
    "sent_at" timestamp with time zone,
    "meta" jsonb not null default '{}'::jsonb,
    "created_at" timestamp with time zone not null default now()
      );


alter table "public"."ops_service_order_deliveries" enable row level security;


  create table "public"."ops_service_orders" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "service_date" date not null,
    "title" text not null default 'Ordine di servizio'::text,
    "message" text not null,
    "attachment_path" text,
    "attachment_name" text,
    "attachment_mime" text,
    "targets" jsonb not null default '{}'::jsonb,
    "created_by_auth_user_id" uuid,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."ops_service_orders" enable row level security;


  create table "public"."playbook_rules" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "title" text not null,
    "rule_json" jsonb not null,
    "evidence" jsonb not null default '[]'::jsonb,
    "active" boolean not null default true,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."playbook_rules" enable row level security;


  create table "public"."pos_table_state" (
    "table_id" uuid not null,
    "restaurant_id" uuid not null,
    "has_order" boolean not null default false,
    "last_order_at" timestamp with time zone,
    "ticket_id" text,
    "amount" numeric,
    "paid" boolean not null default false,
    "paid_at" timestamp with time zone,
    "source" text,
    "note" text,
    "updated_at" timestamp with time zone not null default now(),
    "created_at" timestamp with time zone not null default now(),
    "courses" jsonb,
    "courses_updated_at" timestamp with time zone
      );


alter table "public"."pos_table_state" enable row level security;


  create table "public"."restaurant_ai_config" (
    "restaurant_id" uuid not null,
    "language" text default 'it'::text,
    "tone" text default 'professional'::text,
    "allow_auto_actions" boolean default false,
    "max_actions_per_day" integer default 200,
    "created_at" timestamp with time zone default now(),
    "late_grace_min" integer not null default 15,
    "no_show_min" integer not null default 30,
    "release_table_min" integer not null default 30,
    "long_occ_min" integer not null default 110,
    "notify_channels" jsonb not null default '{"cockpit": true, "telegram": false, "whatsapp": false}'::jsonb
      );


alter table "public"."restaurant_ai_config" enable row level security;


  create table "public"."restaurant_hours" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "dow" integer not null,
    "open_time" time without time zone not null,
    "close_time" time without time zone not null,
    "slot_minutes" integer not null default 15,
    "is_closed" boolean not null default false,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );



  create table "public"."retraining_jobs" (
    "id" bigint not null default nextval('public.retraining_jobs_id_seq'::regclass),
    "job_id" text not null,
    "status" text default 'queued'::text,
    "training_count" integer default 0,
    "patterns_found" integer default 0,
    "error" text,
    "created_at" timestamp with time zone default timezone('utc'::text, now()),
    "completed_at" timestamp with time zone
      );



  create table "public"."service_shift_assignments" (
    "id" uuid not null default gen_random_uuid(),
    "shift_id" uuid not null,
    "restaurant_id" uuid not null,
    "staff_id" uuid not null,
    "role" text not null,
    "area_id" uuid,
    "start_time" time without time zone,
    "end_time" time without time zone,
    "is_floating" boolean not null default false,
    "priority" smallint not null default 100,
    "notes" text,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."service_shift_assignments" enable row level security;


  create table "public"."service_shift_checkins" (
    "id" uuid not null default gen_random_uuid(),
    "shift_id" uuid not null,
    "restaurant_id" uuid not null,
    "staff_id" uuid not null,
    "check_in_at" timestamp with time zone not null default now(),
    "check_out_at" timestamp with time zone,
    "status" text not null default 'present'::text,
    "service_date" date
      );


alter table "public"."service_shift_checkins" enable row level security;


  create table "public"."shift_briefings" (
    "id" uuid not null default gen_random_uuid(),
    "shift_id" uuid not null,
    "restaurant_id" uuid not null,
    "created_by_auth_user_id" uuid,
    "input_text" text,
    "transcript" text,
    "audio_path" text,
    "plan_json" jsonb not null default '{}'::jsonb,
    "rules_binding" boolean not null default true,
    "tactics_flexible" boolean not null default true,
    "created_at" timestamp with time zone not null default now(),
    "audio_object_path" text
      );


alter table "public"."shift_briefings" enable row level security;


  create table "public"."shift_debriefs" (
    "id" uuid not null default gen_random_uuid(),
    "shift_id" uuid not null,
    "restaurant_id" uuid not null,
    "created_by_auth_user_id" uuid,
    "input_text" text,
    "transcript" text,
    "audio_path" text,
    "outcome_json" jsonb not null default '{}'::jsonb,
    "created_at" timestamp with time zone not null default now(),
    "audio_object_path" text
      );


alter table "public"."shift_debriefs" enable row level security;


  create table "public"."staff_absences" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "staff_id" uuid not null,
    "date_from" date not null,
    "date_to" date not null,
    "kind" text not null,
    "note" text,
    "created_by_auth_user_id" uuid,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now()
      );


alter table "public"."staff_absences" enable row level security;


  create table "public"."staff_allocation" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "shift_date" date not null,
    "shift_time" text,
    "role" text,
    "count_allocated" integer,
    "count_recommended_by_ai" integer,
    "actual_efficiency" numeric,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."staff_people" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "full_name" text not null,
    "phone" text,
    "roles" text[] not null default '{}'::text[],
    "skills" jsonb not null default '{}'::jsonb,
    "preferred_area_ids" uuid[] not null default '{}'::uuid[],
    "is_active" boolean not null default true,
    "created_at" timestamp with time zone not null default now(),
    "updated_at" timestamp with time zone not null default now(),
    "department_id" uuid,
    "role_id" uuid,
    "job_title" text,
    "allowed_area_ids" uuid[] not null default '{}'::uuid[]
      );


alter table "public"."staff_people" enable row level security;


  create table "public"."table_events_orphans" (
    "id" uuid,
    "table_id" uuid,
    "event_type" text,
    "source" text,
    "event_time" timestamp with time zone,
    "created_at" timestamp with time zone,
    "restaurant_id" uuid,
    "archived_at" timestamp with time zone
      );



  create table "public"."table_performance" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "table_id" uuid not null,
    "date" date not null,
    "avg_occupied_time_minutes" numeric,
    "turnover_count" integer,
    "total_revenue" numeric,
    "customer_satisfaction_avg" numeric,
    "created_at" timestamp with time zone default now()
      );



  create table "public"."table_positions" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "area_id" uuid not null,
    "table_id" uuid not null,
    "position_x" numeric(10,2) not null default 0,
    "position_y" numeric(10,2) not null default 0,
    "width" numeric(10,2) not null default 100,
    "height" numeric(10,2) not null default 100,
    "rotation" numeric(5,2) not null default 0,
    "created_at" timestamp with time zone default now(),
    "updated_at" timestamp with time zone default now()
      );


alter table "public"."table_positions" enable row level security;


  create table "public"."telegram_logs" (
    "id" bigint not null default nextval('public.telegram_logs_id_seq'::regclass),
    "chat_id" bigint,
    "update_id" bigint,
    "command" text,
    "message_text" text,
    "response_sent" text,
    "error_message" text,
    "created_at" timestamp with time zone default now(),
    "restaurant_id" uuid
      );


alter table "public"."telegram_logs" enable row level security;


  create table "public"."telegram_users" (
    "id" bigint not null,
    "first_name" text,
    "username" text,
    "language_code" text,
    "joined_at" timestamp with time zone default now(),
    "last_active" timestamp with time zone default now(),
    "active" boolean default true,
    "restaurant_id" uuid,
    "registration_code" text
      );


alter table "public"."telegram_users" enable row level security;


  create table "public"."weather_integration" (
    "id" uuid not null default gen_random_uuid(),
    "restaurant_id" uuid not null,
    "date" date not null,
    "weather_code" text,
    "temperature" numeric,
    "rain_percentage" numeric,
    "expected_occupancy_impact" numeric,
    "created_at" timestamp with time zone default now(),
    "current_temperature" numeric,
    "current_weather_code" text,
    "current_observed_at" timestamp with time zone
      );


alter table "public"."admin_notifications" drop column "is_read";

alter table "public"."admin_notifications" drop column "level";

alter table "public"."admin_notifications" drop column "message";

alter table "public"."admin_notifications" drop column "meta";

alter table "public"."admin_notifications" drop column "restaurant_id";

alter table "public"."admin_notifications" add column "body" text not null;

alter table "public"."admin_notifications" add column "metadata" jsonb;

alter table "public"."admin_notifications" add column "read" boolean default false;

alter table "public"."admin_notifications" add column "telegram_user_id" text not null;

alter table "public"."admin_notifications" add column "updated_at" timestamp with time zone default now();

alter table "public"."admin_notifications" alter column "created_at" drop not null;

alter table "public"."admin_notifications" alter column "id" set default nextval('public.admin_notifications_id_seq'::regclass);

alter table "public"."admin_notifications" alter column "id" set data type bigint using "id"::bigint;

alter table "public"."admin_notifications" disable row level security;

alter table "public"."customers" add column "auth_user_id" uuid;

alter table "public"."customers" add column "last_login" timestamp with time zone;

alter table "public"."customers" add column "loyalty_points" integer not null default 0;

alter table "public"."customers" add column "privacy_accepted" boolean not null default false;

alter table "public"."customers" add column "privacy_ip" character varying(64);

alter table "public"."customers" add column "privacy_timestamp" timestamp with time zone;

alter table "public"."customers" add column "privacy_token" character varying(64);

alter table "public"."customers" add column "profile_img_url" text;

alter table "public"."customers" add column "ref_code" character varying(32);

alter table "public"."customers" add column "registered_at" timestamp with time zone not null default now();

alter table "public"."customers" alter column "created_at" drop default;

alter table "public"."customers" alter column "email" set default 'noemail+000000000000@example.com'::character varying;

alter table "public"."customers" alter column "email" set data type character varying(120) using "email"::character varying(120);

alter table "public"."customers" alter column "meta" drop default;

alter table "public"."customers" alter column "name" set default 'Cliente'::character varying;

alter table "public"."customers" alter column "name" set data type character varying(80) using "name"::character varying(80);

alter table "public"."customers" alter column "phone" set not null;

alter table "public"."customers" alter column "status" set default 'active'::character varying;

alter table "public"."customers" alter column "status" set not null;

alter table "public"."customers" alter column "status" set data type character varying(16) using "status"::character varying(16);

alter table "public"."customers" alter column "surname" set default '—'::character varying;

alter table "public"."customers" alter column "surname" set not null;

alter table "public"."customers" alter column "surname" set data type character varying(80) using "surname"::character varying(80);

alter table "public"."customers" alter column "updated_at" drop default;

alter table "public"."interaction_logs" drop column "user_id";

alter table "public"."interaction_logs" alter column "context" drop default;

alter table "public"."interaction_logs" alter column "context" drop not null;

alter table "public"."interaction_logs" alter column "created_at" set default timezone('utc'::text, now());

alter table "public"."interaction_logs" alter column "created_at" drop not null;

alter table "public"."interaction_logs" alter column "user_message" drop not null;

alter table "public"."messages_whatsapp" drop column "error";

alter table "public"."messages_whatsapp" drop column "message";

alter table "public"."messages_whatsapp" drop column "meta";

alter table "public"."messages_whatsapp" drop column "phone";

alter table "public"."messages_whatsapp" drop column "provider_id";

alter table "public"."messages_whatsapp" add column "customer_phone" text not null;

alter table "public"."messages_whatsapp" add column "direction" text not null;

alter table "public"."messages_whatsapp" add column "media_mime" text;

alter table "public"."messages_whatsapp" add column "media_url" text;

alter table "public"."messages_whatsapp" add column "message_body" text not null;

alter table "public"."messages_whatsapp" add column "message_type" text not null default 'text'::text;

alter table "public"."messages_whatsapp" add column "meta_message_id" text;

alter table "public"."messages_whatsapp" add column "reservation_id" uuid;

alter table "public"."messages_whatsapp" add column "template_name" text;

alter table "public"."notification_logs" drop column "channel";

alter table "public"."notification_logs" drop column "error";

alter table "public"."notification_logs" drop column "meta";

alter table "public"."notification_logs" drop column "recipient";

alter table "public"."notification_logs" drop column "template";

alter table "public"."notification_logs" add column "error_message" text;

alter table "public"."notification_logs" add column "media_url" text;

alter table "public"."notification_logs" add column "message_type" text;

alter table "public"."notification_logs" add column "notification_method" text not null;

alter table "public"."notification_logs" add column "recipient_id" text not null;

alter table "public"."notification_logs" add column "reservation_id" uuid not null;

alter table "public"."notification_logs" add column "sent_at" timestamp with time zone default now();

alter table "public"."notification_logs" alter column "created_at" drop not null;

alter table "public"."notification_logs" alter column "status" set default 'sent'::text;

alter table "public"."ops_audio_jobs" add column "error_message" text;

alter table "public"."ops_audio_jobs" add column "json_result" jsonb;

alter table "public"."ops_memory_items" alter column "category" set not null;

alter table "public"."ops_memory_items" alter column "source_job_id" set not null;

alter table "public"."ops_memory_items" alter column "title" set not null;

alter table "public"."reservations" add column "adults" integer;

alter table "public"."reservations" add column "area_id" uuid;

alter table "public"."reservations" add column "check_in_at" timestamp with time zone;

alter table "public"."reservations" add column "check_out_at" timestamp with time zone;

alter table "public"."reservations" add column "checked_in_at" timestamp with time zone;

alter table "public"."reservations" add column "checked_in_by_telegram_user_id" text;

alter table "public"."reservations" add column "children" integer;

alter table "public"."reservations" add column "guests_adults" integer default 1;

alter table "public"."reservations" add column "guests_children" integer default 0;

alter table "public"."reservations" add column "meta" jsonb default '{}'::jsonb;

alter table "public"."reservations" add column "notes" text;

alter table "public"."reservations" add column "notification_error" text;

alter table "public"."reservations" add column "notification_method" text default 'telegram'::text;

alter table "public"."reservations" add column "notification_sent_at" timestamp with time zone;

alter table "public"."reservations" add column "overbooking_status" character varying(50) default 'confirmed'::character varying;

alter table "public"."reservations" add column "qr_image_url" text;

alter table "public"."reservations" add column "qr_url" text;

alter table "public"."reservations" add column "source" text default 'chat'::text;

alter table "public"."reservations" add column "special_requests" text;

alter table "public"."reservations" alter column "area" set default 'sala_principale'::text;

alter table "public"."reservations" alter column "created_at" set default CURRENT_TIMESTAMP;

alter table "public"."reservations" alter column "created_at" drop not null;

alter table "public"."reservations" alter column "created_at" set data type timestamp without time zone using "created_at"::timestamp without time zone;

alter table "public"."reservations" alter column "date" set not null;

alter table "public"."reservations" alter column "id" set default extensions.uuid_generate_v4();

alter table "public"."reservations" alter column "name" set not null;

alter table "public"."reservations" alter column "pax" drop default;

alter table "public"."reservations" alter column "phone" set not null;

alter table "public"."reservations" alter column "status" set default 'confirmed'::text;

alter table "public"."reservations" alter column "time" set not null;

alter table "public"."reservations" alter column "updated_at" drop default;

alter table "public"."reservations" alter column "updated_at" drop not null;

alter table "public"."restaurant_areas" drop column "sort_order";

alter table "public"."restaurant_areas" drop column "theme";

alter table "public"."restaurant_areas" add column "max_tables" integer default 10;

alter table "public"."restaurant_areas" add column "public_visible" boolean not null default true;

alter table "public"."restaurant_areas" alter column "created_at" drop not null;

alter table "public"."restaurant_areas" alter column "created_at" set data type timestamp without time zone using "created_at"::timestamp without time zone;

alter table "public"."restaurant_areas" alter column "restaurant_id" drop not null;

alter table "public"."restaurant_areas" alter column "updated_at" drop not null;

alter table "public"."restaurant_areas" alter column "updated_at" set data type timestamp without time zone using "updated_at"::timestamp without time zone;

alter table "public"."restaurant_closures" drop column "closure_date";

alter table "public"."restaurant_closures" add column "date" date not null;

alter table "public"."restaurant_closures" disable row level security;

alter table "public"."restaurant_member_invites" drop column "created_by";

alter table "public"."restaurant_member_invites" add column "accepted_auth_user_id" uuid;

alter table "public"."restaurant_member_invites" add column "expires_at" timestamp with time zone;

alter table "public"."restaurant_member_invites" add column "full_name" text;

alter table "public"."restaurant_member_invites" add column "phone" text;

alter table "public"."restaurant_member_invites" add column "status" text not null default 'pending'::text;

alter table "public"."restaurant_member_invites" add column "telegram_chat_id" text;

alter table "public"."restaurant_members" add column "email" text;

alter table "public"."restaurant_members" add column "full_name" text;

alter table "public"."restaurant_members" add column "phone" text;

alter table "public"."restaurant_members" add column "telegram_chat_id" text;

alter table "public"."restaurant_members" alter column "role" drop default;

alter table "public"."restaurant_members" alter column "user_id" set not null;

alter table "public"."restaurant_settings" drop column "currency";

alter table "public"."restaurant_settings" drop column "max_pax";

alter table "public"."restaurant_settings" drop column "prefs";

alter table "public"."restaurant_settings" drop column "timezone";

alter table "public"."restaurant_settings" add column "closed_days" text[] default '{}'::text[];

alter table "public"."restaurant_settings" add column "closing_time" time without time zone;

alter table "public"."restaurant_settings" add column "enable_time_slots" boolean default false;

alter table "public"."restaurant_settings" add column "evening_end_time" time without time zone default '23:00:00'::time without time zone;

alter table "public"."restaurant_settings" add column "evening_start_time" time without time zone default '19:00:00'::time without time zone;

alter table "public"."restaurant_settings" add column "global_capacity" integer default 200;

alter table "public"."restaurant_settings" add column "id" bigint generated always as identity not null;

alter table "public"."restaurant_settings" add column "lunch_end_time" time without time zone default '15:00:00'::time without time zone;

alter table "public"."restaurant_settings" add column "lunch_start_time" time without time zone default '11:00:00'::time without time zone;

alter table "public"."restaurant_settings" add column "opening_time" time without time zone;

alter table "public"."restaurant_settings" alter column "created_at" drop not null;

alter table "public"."restaurant_settings" alter column "created_at" set data type timestamp without time zone using "created_at"::timestamp without time zone;

alter table "public"."restaurant_settings" alter column "updated_at" drop not null;

alter table "public"."restaurant_settings" alter column "updated_at" set data type timestamp without time zone using "updated_at"::timestamp without time zone;

alter table "public"."restaurants" drop column "brand_name";

alter table "public"."restaurants" add column "address" text;

alter table "public"."restaurants" add column "capacity_per_slot" integer not null default 200;

alter table "public"."restaurants" add column "city" text;

alter table "public"."restaurants" add column "closed_weekdays" integer[] not null default '{}'::integer[];

alter table "public"."restaurants" add column "closures" jsonb default '[]'::jsonb;

alter table "public"."restaurants" add column "country" text default 'IT'::text;

alter table "public"."restaurants" add column "cover_url" text;

alter table "public"."restaurants" add column "email" text;

alter table "public"."restaurants" add column "notification_methods" jsonb default '["telegram"]'::jsonb;

alter table "public"."restaurants" add column "operating_hours" jsonb;

alter table "public"."restaurants" add column "owner_email" text;

alter table "public"."restaurants" add column "phone" text;

alter table "public"."restaurants" add column "public_display_name" text;

alter table "public"."restaurants" add column "public_enabled" boolean not null default false;

alter table "public"."restaurants" add column "public_place_type" text;

alter table "public"."restaurants" add column "public_tagline" text;

alter table "public"."restaurants" add column "slot_step_minutes" integer not null default 15;

alter table "public"."restaurants" add column "telegram_notifications_enabled" boolean default true;

alter table "public"."restaurants" add column "telegram_user_id" text;

alter table "public"."restaurants" alter column "created_at" drop not null;

alter table "public"."restaurants" alter column "default_language" drop not null;

alter table "public"."restaurants" alter column "name" drop default;

alter table "public"."restaurants" alter column "slug" set not null;

alter table "public"."restaurants" alter column "timezone" drop not null;

alter table "public"."restaurants" alter column "updated_at" drop not null;

alter table "public"."restaurants" enable row level security;

alter table "public"."service_shifts" drop column "time_end";

alter table "public"."service_shifts" drop column "time_start";

alter table "public"."service_shifts" drop column "title";

alter table "public"."service_shifts" add column "expected_pax" integer;

alter table "public"."service_shifts" add column "label" text not null default 'Servizio'::text;

alter table "public"."service_shifts" add column "notes" text;

alter table "public"."service_shifts" add column "peak_end" time without time zone;

alter table "public"."service_shifts" add column "peak_start" time without time zone;

alter table "public"."service_shifts" alter column "service_date" set not null;

alter table "public"."service_shifts" enable row level security;

alter table "public"."table_events" drop column "area_id";

alter table "public"."table_events" drop column "created_by";

alter table "public"."table_events" drop column "payload";

alter table "public"."table_events" add column "event_time" timestamp with time zone not null;

alter table "public"."table_events" add column "source" text not null;

alter table "public"."table_events" alter column "created_at" drop not null;

alter table "public"."table_events" disable row level security;

alter table "public"."table_layouts" drop column "layout";

alter table "public"."table_layouts" drop column "version";

alter table "public"."table_layouts" add column "layout_data" jsonb not null;

alter table "public"."table_layouts" alter column "area_id" set not null;

alter table "public"."table_layouts" alter column "created_at" drop not null;

alter table "public"."table_layouts" alter column "created_at" set data type timestamp without time zone using "created_at"::timestamp without time zone;

alter table "public"."table_layouts" alter column "name" set default 'layout'::text;

alter table "public"."table_layouts" alter column "name" drop not null;

alter table "public"."table_layouts" alter column "restaurant_id" drop not null;

alter table "public"."table_layouts" alter column "updated_at" drop not null;

alter table "public"."table_layouts" alter column "updated_at" set data type timestamp without time zone using "updated_at"::timestamp without time zone;

alter table "public"."table_occupancy" drop column "checked_in_at";

alter table "public"."table_occupancy" drop column "guest_name";

alter table "public"."table_occupancy" drop column "pax_seated";

alter table "public"."table_occupancy" drop column "reservation_id";

alter table "public"."table_occupancy" drop column "reserved_time";

alter table "public"."table_occupancy" drop column "table_id";

alter table "public"."table_occupancy" add column "actual_check_out" timestamp with time zone;

alter table "public"."table_occupancy" add column "capacity" integer not null default 2;

alter table "public"."table_occupancy" add column "check_in_time" timestamp with time zone;

alter table "public"."table_occupancy" add column "current_reservation_id" uuid;

alter table "public"."table_occupancy" add column "estimated_check_out" timestamp with time zone;

alter table "public"."table_occupancy" add column "fully_seated" boolean default false;

alter table "public"."table_occupancy" add column "fully_seated_at" timestamp with time zone;

alter table "public"."table_occupancy" add column "guests_count" integer;

alter table "public"."table_occupancy" add column "h" integer not null default 80;

alter table "public"."table_occupancy" add column "locked" boolean not null default false;

alter table "public"."table_occupancy" add column "rotation" integer not null default 0;

alter table "public"."table_occupancy" add column "shape" text not null default 'square'::text;

alter table "public"."table_occupancy" add column "table_label" text;

alter table "public"."table_occupancy" add column "table_number" integer not null;

alter table "public"."table_occupancy" add column "w" integer not null default 120;

alter table "public"."table_occupancy" add column "x" integer not null default 0;

alter table "public"."table_occupancy" add column "y" integer not null default 0;

alter table "public"."table_occupancy" alter column "area_id" set not null;

alter table "public"."table_occupancy" alter column "created_at" drop not null;

alter table "public"."table_occupancy" alter column "status" drop not null;

alter table "public"."table_occupancy" alter column "updated_at" drop not null;

alter table "public"."table_occupancy" disable row level security;

alter table "public"."telegram_webhook_logs" drop column "payload";

alter table "public"."telegram_webhook_logs" drop column "restaurant_id";

alter table "public"."telegram_webhook_logs" add column "chat_id" bigint not null;

alter table "public"."telegram_webhook_logs" add column "chat_type" text;

alter table "public"."telegram_webhook_logs" add column "contact_phone" text;

alter table "public"."telegram_webhook_logs" add column "error_message" text;

alter table "public"."telegram_webhook_logs" add column "file_ids" text;

alter table "public"."telegram_webhook_logs" add column "location_data" jsonb;

alter table "public"."telegram_webhook_logs" add column "message_type" text;

alter table "public"."telegram_webhook_logs" add column "processed" boolean default false;

alter table "public"."telegram_webhook_logs" add column "raw_data" jsonb;

alter table "public"."telegram_webhook_logs" add column "text_preview" text;

alter table "public"."telegram_webhook_logs" add column "token" text not null;

alter table "public"."telegram_webhook_logs" add column "update_id" bigint not null;

alter table "public"."telegram_webhook_logs" add column "updated_at" timestamp with time zone default now();

alter table "public"."telegram_webhook_logs" add column "user_id" bigint;

alter table "public"."telegram_webhook_logs" add column "user_name" text;

alter table "public"."telegram_webhook_logs" alter column "created_at" drop not null;

alter table "public"."telegram_webhook_logs" alter column "id" set default nextval('public.telegram_webhook_logs_id_seq'::regclass);

alter table "public"."telegram_webhook_logs" alter column "id" set data type bigint using "id"::bigint;

alter table "public"."telegram_webhook_logs" disable row level security;

alter table "public"."time_slots" drop column "capacity";

alter table "public"."time_slots" drop column "meta";

alter table "public"."time_slots" drop column "slot_step_minutes";

alter table "public"."time_slots" add column "max_capacity" integer default 100;

alter table "public"."time_slots" alter column "created_at" drop not null;

alter table "public"."time_slots" alter column "created_at" set data type timestamp without time zone using "created_at"::timestamp without time zone;

alter table "public"."time_slots" alter column "day_of_week" set not null;

alter table "public"."time_slots" alter column "day_of_week" set data type text using "day_of_week"::text;

alter table "public"."time_slots" alter column "end_time" set data type time without time zone using "end_time"::time without time zone;

alter table "public"."time_slots" alter column "restaurant_id" drop not null;

alter table "public"."time_slots" alter column "start_time" set data type time without time zone using "start_time"::time without time zone;

alter table "public"."time_slots" alter column "updated_at" drop not null;

alter table "public"."time_slots" alter column "updated_at" set data type timestamp without time zone using "updated_at"::timestamp without time zone;

alter table "public"."user_settings" drop column "created_at";

alter table "public"."user_settings" drop column "id";

alter table "public"."user_settings" drop column "locale";

alter table "public"."user_settings" drop column "prefs";

alter table "public"."user_settings" drop column "restaurant_id";

alter table "public"."user_settings" drop column "settings";

alter table "public"."user_settings" drop column "user_id";

alter table "public"."user_settings" alter column "auth_user_id" set not null;

alter table "public"."waiting_list" drop column "area_id";

alter table "public"."waiting_list" drop column "created_by";

alter table "public"."waiting_list" drop column "notes";

alter table "public"."waiting_list" drop column "pax";

alter table "public"."waiting_list" drop column "updated_at";

alter table "public"."waiting_list" add column "party_size" integer;

alter table "public"."waiting_list" alter column "created_at" drop not null;

alter table "public"."waiting_list" alter column "name" set data type character varying(255) using "name"::character varying(255);

alter table "public"."waiting_list" alter column "phone" set data type character varying(20) using "phone"::character varying(20);

alter table "public"."waiting_list" alter column "reservation_time" set not null;

alter table "public"."waiting_list" alter column "reservation_time" set data type time without time zone using "reservation_time"::time without time zone;

alter table "public"."waiting_list" alter column "restaurant_id" drop not null;

alter table "public"."waiting_list" alter column "status" set default 'pending'::character varying;

alter table "public"."waiting_list" alter column "status" drop not null;

alter table "public"."waiting_list" alter column "status" set data type character varying(50) using "status"::character varying(50);

alter sequence "public"."admin_notifications_id_seq" owned by "public"."admin_notifications"."id";

alter sequence "public"."ai_docs_id_seq" owned by "public"."ai_docs"."id";

alter sequence "public"."analytics_predictions_id_seq" owned by "public"."analytics_predictions"."id";

alter sequence "public"."cockpit_anomaly_alerts_id_seq" owned by "public"."cockpit_anomaly_alerts"."id";

alter sequence "public"."cockpit_hourly_snapshots_id_seq" owned by "public"."cockpit_hourly_snapshots"."id";

alter sequence "public"."cockpit_table_performance_id_seq" owned by "public"."cockpit_table_performance"."id";

alter sequence "public"."director_notifications_log_id_seq" owned by "public"."director_notifications_log"."id";

alter sequence "public"."retraining_jobs_id_seq" owned by "public"."retraining_jobs"."id";

alter sequence "public"."telegram_logs_id_seq" owned by "public"."telegram_logs"."id";

alter sequence "public"."telegram_webhook_logs_id_seq" owned by "public"."telegram_webhook_logs"."id";

CREATE UNIQUE INDEX ai_action_drafts_pkey ON public.ai_action_drafts USING btree (id);

CREATE UNIQUE INDEX ai_alerts_log_pkey ON public.ai_alerts_log USING btree (id);

CREATE INDEX ai_docs_active_idx ON public.ai_docs USING btree (restaurant_id, is_active);

CREATE INDEX ai_docs_content_trgm_idx ON public.ai_docs USING gin (content public.gin_trgm_ops);

CREATE INDEX ai_docs_meta_chapter_id_idx ON public.ai_docs USING btree (((meta ->> 'chapter_id'::text)));

CREATE INDEX ai_docs_meta_status_idx ON public.ai_docs USING btree (((meta ->> 'status'::text)));

CREATE UNIQUE INDEX ai_docs_one_active_per_global_section ON public.ai_docs USING btree (section) WHERE ((is_active = true) AND (restaurant_id IS NULL));

CREATE UNIQUE INDEX ai_docs_one_active_per_tenant_section ON public.ai_docs USING btree (restaurant_id, section) WHERE ((is_active = true) AND (restaurant_id IS NOT NULL));

CREATE UNIQUE INDEX ai_docs_pkey ON public.ai_docs USING btree (id);

CREATE INDEX ai_docs_restaurant_section_idx ON public.ai_docs USING btree (restaurant_id, section);

CREATE INDEX ai_docs_section_active_idx ON public.ai_docs USING btree (section, is_active);

CREATE UNIQUE INDEX ai_embeddings_pkey ON public.ai_embeddings USING btree (id);

CREATE UNIQUE INDEX ai_retrain_state_pkey ON public.ai_retrain_state USING btree (id);

CREATE UNIQUE INDEX analytics_daily_summary_pkey ON public.analytics_daily_summary USING btree (id);

CREATE UNIQUE INDEX analytics_predictions_pkey ON public.analytics_predictions USING btree (id);

CREATE UNIQUE INDEX analytics_predictions_restaurant_id_prediction_date_key ON public.analytics_predictions USING btree (restaurant_id, prediction_date);

CREATE UNIQUE INDEX analytics_snapshots_pkey ON public.analytics_snapshots USING btree (id);

CREATE UNIQUE INDEX cockpit_anomaly_alerts_pkey ON public.cockpit_anomaly_alerts USING btree (id);

CREATE UNIQUE INDEX cockpit_hourly_snapshots_pkey ON public.cockpit_hourly_snapshots USING btree (id);

CREATE UNIQUE INDEX cockpit_hourly_snapshots_restaurant_id_snapshot_date_snapsh_key ON public.cockpit_hourly_snapshots USING btree (restaurant_id, snapshot_date, snapshot_hour);

CREATE UNIQUE INDEX cockpit_table_performance_pkey ON public.cockpit_table_performance USING btree (id);

CREATE UNIQUE INDEX cockpit_table_performance_restaurant_id_table_id_key ON public.cockpit_table_performance USING btree (restaurant_id, table_id);

CREATE UNIQUE INDEX customers_email_key ON public.customers USING btree (email);

CREATE UNIQUE INDEX day_schedules_day_of_week_key ON public.day_schedules USING btree (day_of_week);

CREATE UNIQUE INDEX day_schedules_pkey ON public.day_schedules USING btree (id);

CREATE UNIQUE INDEX director_notifications_log_pkey ON public.director_notifications_log USING btree (id);

CREATE INDEX idx_admin_notifications_created_at ON public.admin_notifications USING btree (created_at DESC);

CREATE INDEX idx_admin_notifications_read ON public.admin_notifications USING btree (read);

CREATE INDEX idx_admin_notifications_telegram_user_id ON public.admin_notifications USING btree (telegram_user_id);

CREATE INDEX idx_ai_docs_content ON public.ai_docs USING gin (to_tsvector('italian'::regconfig, content));

CREATE INDEX idx_ai_docs_tags ON public.ai_docs USING gin (tags);

CREATE INDEX idx_analytics_pred_date ON public.analytics_predictions USING btree (prediction_date);

CREATE INDEX idx_analytics_pred_restaurant ON public.analytics_predictions USING btree (restaurant_id);

CREATE INDEX idx_anomaly_restaurant ON public.cockpit_anomaly_alerts USING btree (restaurant_id);

CREATE INDEX idx_anomaly_severity ON public.cockpit_anomaly_alerts USING btree (severity);

CREATE INDEX idx_anomaly_table ON public.cockpit_anomaly_alerts USING btree (table_id);

CREATE INDEX idx_anomaly_unresolved ON public.cockpit_anomaly_alerts USING btree (resolved_at) WHERE (resolved_at IS NULL);

CREATE INDEX idx_cockpit_snap_date ON public.cockpit_hourly_snapshots USING btree (snapshot_date);

CREATE INDEX idx_cockpit_snap_restaurant ON public.cockpit_hourly_snapshots USING btree (restaurant_id);

CREATE UNIQUE INDEX idx_customers_email ON public.customers USING btree (email);

CREATE INDEX idx_customers_phone ON public.customers USING btree (phone);

CREATE INDEX idx_customers_status ON public.customers USING btree (status);

CREATE INDEX idx_director_notif_restaurant ON public.director_notifications_log USING btree (restaurant_id);

CREATE INDEX idx_director_notif_timestamp ON public.director_notifications_log USING btree ("timestamp" DESC);

CREATE INDEX idx_interaction_logs_created_at ON public.interaction_logs USING btree (created_at);

CREATE INDEX idx_interaction_logs_feedback ON public.interaction_logs USING btree (user_feedback);

CREATE INDEX idx_interaction_logs_user_message ON public.interaction_logs USING gin (to_tsvector('italian'::regconfig, user_message));

CREATE INDEX idx_messages_whatsapp_created_at ON public.messages_whatsapp USING btree (created_at);

CREATE INDEX idx_messages_whatsapp_phone ON public.messages_whatsapp USING btree (customer_phone);

CREATE INDEX idx_messages_whatsapp_reservation ON public.messages_whatsapp USING btree (reservation_id);

CREATE INDEX idx_messages_whatsapp_restaurant_id ON public.messages_whatsapp USING btree (restaurant_id);

CREATE INDEX idx_messages_whatsapp_restaurant_reservation ON public.messages_whatsapp USING btree (restaurant_id, reservation_id);

CREATE INDEX idx_notification_logs_reservation ON public.notification_logs USING btree (reservation_id);

CREATE INDEX idx_notification_logs_restaurant ON public.notification_logs USING btree (restaurant_id);

CREATE INDEX idx_ops_departments_active ON public.ops_departments USING btree (restaurant_id, is_active);

CREATE INDEX idx_ops_departments_restaurant ON public.ops_departments USING btree (restaurant_id);

CREATE INDEX idx_ops_role_area_rules_restaurant ON public.ops_role_area_rules USING btree (restaurant_id);

CREATE INDEX idx_ops_roles_active ON public.ops_roles USING btree (restaurant_id, is_active);

CREATE INDEX idx_ops_roles_department ON public.ops_roles USING btree (restaurant_id, department_id);

CREATE INDEX idx_ops_roles_restaurant ON public.ops_roles USING btree (restaurant_id);

CREATE INDEX idx_ops_service_order_deliveries_order ON public.ops_service_order_deliveries USING btree (order_id);

CREATE INDEX idx_ops_service_order_deliveries_restaurant ON public.ops_service_order_deliveries USING btree (restaurant_id, created_at DESC);

CREATE INDEX idx_ops_service_orders_restaurant_created ON public.ops_service_orders USING btree (restaurant_id, created_at DESC);

CREATE INDEX idx_ops_service_orders_restaurant_date ON public.ops_service_orders USING btree (restaurant_id, service_date);

CREATE INDEX idx_perf_restaurant ON public.cockpit_table_performance USING btree (restaurant_id);

CREATE INDEX idx_perf_slow ON public.cockpit_table_performance USING btree (is_slow);

CREATE INDEX idx_perf_table ON public.cockpit_table_performance USING btree (table_id);

CREATE INDEX idx_playbook_rules_restaurant ON public.playbook_rules USING btree (restaurant_id);

CREATE INDEX idx_reservations_notification_method ON public.reservations USING btree (notification_method);

CREATE INDEX idx_reservations_restaurant_date ON public.reservations USING btree (restaurant_id, date);

CREATE INDEX idx_reservations_restaurant_date_time ON public.reservations USING btree (restaurant_id, date, "time");

CREATE INDEX idx_restaurant_closures_restaurant_date ON public.restaurant_closures USING btree (restaurant_id, date);

CREATE INDEX idx_restaurant_hours_restaurant ON public.restaurant_hours USING btree (restaurant_id);

CREATE INDEX idx_restaurant_members_restaurant ON public.restaurant_members USING btree (restaurant_id);

CREATE INDEX idx_restaurant_members_user ON public.restaurant_members USING btree (auth_user_id);

CREATE INDEX idx_restaurants_slug ON public.restaurants USING btree (slug);

CREATE INDEX idx_restaurants_telegram_user ON public.restaurants USING btree (telegram_user_id);

CREATE INDEX idx_retraining_jobs_created_at ON public.retraining_jobs USING btree (created_at);

CREATE INDEX idx_retraining_jobs_status ON public.retraining_jobs USING btree (status);

CREATE INDEX idx_service_shifts_restaurant_date ON public.service_shifts USING btree (restaurant_id, service_date);

CREATE INDEX idx_shift_assignments_area ON public.service_shift_assignments USING btree (restaurant_id, area_id);

CREATE INDEX idx_shift_assignments_restaurant ON public.service_shift_assignments USING btree (restaurant_id);

CREATE INDEX idx_shift_assignments_shift ON public.service_shift_assignments USING btree (shift_id);

CREATE INDEX idx_shift_briefings_restaurant ON public.shift_briefings USING btree (restaurant_id);

CREATE INDEX idx_shift_briefings_shift ON public.shift_briefings USING btree (shift_id);

CREATE INDEX idx_shift_checkins_restaurant ON public.service_shift_checkins USING btree (restaurant_id);

CREATE INDEX idx_shift_checkins_shift ON public.service_shift_checkins USING btree (shift_id);

CREATE INDEX idx_shift_debriefs_restaurant ON public.shift_debriefs USING btree (restaurant_id);

CREATE INDEX idx_shift_debriefs_shift ON public.shift_debriefs USING btree (shift_id);

CREATE INDEX idx_staff_absences_restaurant_range ON public.staff_absences USING btree (restaurant_id, date_from, date_to);

CREATE INDEX idx_staff_absences_staff_range ON public.staff_absences USING btree (staff_id, date_from, date_to);

CREATE INDEX idx_staff_people_active ON public.staff_people USING btree (restaurant_id, is_active);

CREATE INDEX idx_staff_people_department ON public.staff_people USING btree (restaurant_id, department_id);

CREATE INDEX idx_staff_people_restaurant ON public.staff_people USING btree (restaurant_id);

CREATE INDEX idx_staff_people_role ON public.staff_people USING btree (restaurant_id, role_id);

CREATE INDEX idx_table_occupancy_area ON public.table_occupancy USING btree (area_id);

CREATE INDEX idx_table_occupancy_status ON public.table_occupancy USING btree (status);

CREATE INDEX idx_telegram_logs_chat_id ON public.telegram_webhook_logs USING btree (chat_id);

CREATE INDEX idx_telegram_logs_created_at ON public.telegram_webhook_logs USING btree (created_at DESC);

CREATE INDEX idx_telegram_logs_restaurant_id ON public.telegram_logs USING btree (restaurant_id);

CREATE INDEX idx_telegram_logs_update_id ON public.telegram_webhook_logs USING btree (update_id);

CREATE INDEX idx_telegram_logs_user_id ON public.telegram_webhook_logs USING btree (user_id);

CREATE INDEX idx_telegram_users_registration_code ON public.telegram_users USING btree (registration_code);

CREATE INDEX idx_telegram_users_restaurant_id ON public.telegram_users USING btree (restaurant_id);

CREATE INDEX idx_tp_area ON public.table_positions USING btree (area_id);

CREATE INDEX idx_tp_restaurant ON public.table_positions USING btree (restaurant_id);

CREATE INDEX idx_tp_table ON public.table_positions USING btree (table_id);

CREATE UNIQUE INDEX menu_items_pkey ON public.menu_items USING btree (id);

CREATE INDEX messages_whatsapp_restaurant_created_at_idx ON public.messages_whatsapp USING btree (restaurant_id, created_at DESC);

CREATE INDEX messages_whatsapp_restaurant_id_created_at_idx ON public.messages_whatsapp USING btree (restaurant_id, created_at DESC);

CREATE UNIQUE INDEX ops_departments_pkey ON public.ops_departments USING btree (id);

CREATE UNIQUE INDEX ops_departments_restaurant_id_name_key ON public.ops_departments USING btree (restaurant_id, name);

CREATE INDEX ops_director_cards_notify_idx ON public.ops_director_cards USING btree (restaurant_id, priority_score DESC, created_at DESC) WHERE ((status = ANY (ARRAY['open'::text, 'ack'::text])) AND (severity = ANY (ARRAY['warn'::public.ops_card_severity, 'critical'::public.ops_card_severity])));

CREATE INDEX ops_director_cards_notify_idx2 ON public.ops_director_cards USING btree (restaurant_id, status, severity, priority_score DESC, priority DESC, created_at DESC) WHERE ((status = ANY (ARRAY['open'::text, 'todo'::text, 'pending'::text])) AND (severity = ANY (ARRAY['warn'::public.ops_card_severity, 'critical'::public.ops_card_severity])));

CREATE UNIQUE INDEX ops_role_area_rules_pkey ON public.ops_role_area_rules USING btree (id);

CREATE UNIQUE INDEX ops_role_area_rules_role_id_key ON public.ops_role_area_rules USING btree (role_id);

CREATE UNIQUE INDEX ops_roles_pkey ON public.ops_roles USING btree (id);

CREATE UNIQUE INDEX ops_roles_restaurant_id_name_key ON public.ops_roles USING btree (restaurant_id, name);

CREATE UNIQUE INDEX ops_service_order_deliveries_pkey ON public.ops_service_order_deliveries USING btree (id);

CREATE UNIQUE INDEX ops_service_orders_pkey ON public.ops_service_orders USING btree (id);

CREATE UNIQUE INDEX playbook_rules_pkey ON public.playbook_rules USING btree (id);

CREATE INDEX pos_table_state_paid_idx ON public.pos_table_state USING btree (paid);

CREATE UNIQUE INDEX pos_table_state_pkey ON public.pos_table_state USING btree (table_id);

CREATE INDEX pos_table_state_rest_idx ON public.pos_table_state USING btree (restaurant_id);

CREATE UNIQUE INDEX pos_table_state_rest_table_ux ON public.pos_table_state USING btree (restaurant_id, table_id);

CREATE INDEX pos_table_state_restaurant_id_idx ON public.pos_table_state USING btree (restaurant_id);

CREATE INDEX reservations_area_id_idx ON public.reservations USING btree (area_id);

CREATE INDEX reservations_meta_idx ON public.reservations USING gin (meta);

CREATE INDEX reservations_restaurant_date_idx ON public.reservations USING btree (restaurant_id, date);

CREATE INDEX reservations_restaurant_date_time_idx ON public.reservations USING btree (restaurant_id, date, "time");

CREATE UNIQUE INDEX restaurant_ai_config_pkey ON public.restaurant_ai_config USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurant_ai_config_restaurant_id_uidx ON public.restaurant_ai_config USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurant_ai_config_restaurant_id_uq ON public.restaurant_ai_config USING btree (restaurant_id);

CREATE INDEX restaurant_areas_public_visible_idx ON public.restaurant_areas USING btree (restaurant_id, public_visible);

CREATE UNIQUE INDEX restaurant_areas_unique_name_per_restaurant ON public.restaurant_areas USING btree (restaurant_id, lower(name));

CREATE UNIQUE INDEX restaurant_closures_restaurant_id_date_key ON public.restaurant_closures USING btree (restaurant_id, date);

CREATE UNIQUE INDEX restaurant_hours_pkey ON public.restaurant_hours USING btree (id);

CREATE UNIQUE INDEX restaurant_hours_restaurant_id_dow_key ON public.restaurant_hours USING btree (restaurant_id, dow);

CREATE INDEX restaurant_member_invites_email_idx ON public.restaurant_member_invites USING btree (email);

CREATE INDEX restaurant_member_invites_status_idx ON public.restaurant_member_invites USING btree (status);

CREATE UNIQUE INDEX restaurant_member_invites_token_key ON public.restaurant_member_invites USING btree (token);

CREATE INDEX restaurant_members_restaurant_auth_user_idx ON public.restaurant_members USING btree (restaurant_id, auth_user_id);

CREATE UNIQUE INDEX restaurant_members_restaurant_email_uniq ON public.restaurant_members USING btree (restaurant_id, email);

CREATE INDEX restaurant_members_restaurant_idx ON public.restaurant_members USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurant_members_restaurant_user_unique ON public.restaurant_members USING btree (restaurant_id, user_id);

CREATE UNIQUE INDEX restaurant_members_unique ON public.restaurant_members USING btree (restaurant_id, auth_user_id);

CREATE INDEX restaurant_members_user_idx ON public.restaurant_members USING btree (auth_user_id);

CREATE INDEX restaurant_settings_restaurant_id_idx ON public.restaurant_settings USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurant_settings_restaurant_id_unique ON public.restaurant_settings USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurants_slug_key ON public.restaurants USING btree (slug);

CREATE UNIQUE INDEX retraining_jobs_job_id_key ON public.retraining_jobs USING btree (job_id);

CREATE UNIQUE INDEX retraining_jobs_pkey ON public.retraining_jobs USING btree (id);

CREATE UNIQUE INDEX service_shift_assignments_pkey ON public.service_shift_assignments USING btree (id);

CREATE UNIQUE INDEX service_shift_checkins_pkey ON public.service_shift_checkins USING btree (id);

CREATE INDEX service_shift_checkins_restaurant_date_idx ON public.service_shift_checkins USING btree (restaurant_id, service_date);

CREATE INDEX service_shift_checkins_restaurant_service_date_idx ON public.service_shift_checkins USING btree (restaurant_id, service_date);

CREATE UNIQUE INDEX service_shift_checkins_shift_id_staff_id_key ON public.service_shift_checkins USING btree (shift_id, staff_id);

CREATE UNIQUE INDEX service_shifts_one_per_day ON public.service_shifts USING btree (restaurant_id, service_date);

CREATE UNIQUE INDEX service_shifts_restaurant_id_service_date_key ON public.service_shifts USING btree (restaurant_id, service_date);

CREATE UNIQUE INDEX shift_briefings_pkey ON public.shift_briefings USING btree (id);

CREATE UNIQUE INDEX shift_debriefs_pkey ON public.shift_debriefs USING btree (id);

CREATE UNIQUE INDEX staff_absences_pkey ON public.staff_absences USING btree (id);

CREATE UNIQUE INDEX staff_allocation_pkey ON public.staff_allocation USING btree (id);

CREATE UNIQUE INDEX staff_people_pkey ON public.staff_people USING btree (id);

CREATE INDEX table_events_restaurant_time_idx ON public.table_events USING btree (restaurant_id, event_time DESC);

CREATE UNIQUE INDEX table_performance_pkey ON public.table_performance USING btree (id);

CREATE UNIQUE INDEX table_positions_pkey ON public.table_positions USING btree (id);

CREATE UNIQUE INDEX telegram_logs_pkey ON public.telegram_logs USING btree (id);

CREATE UNIQUE INDEX telegram_logs_update_id_key ON public.telegram_logs USING btree (update_id);

CREATE UNIQUE INDEX telegram_users_pkey ON public.telegram_users USING btree (id);

CREATE UNIQUE INDEX telegram_users_registration_code_key ON public.telegram_users USING btree (registration_code);

CREATE UNIQUE INDEX telegram_webhook_logs_update_id_key ON public.telegram_webhook_logs USING btree (update_id);

CREATE UNIQUE INDEX unique_table_position ON public.table_positions USING btree (area_id, table_id);

CREATE UNIQUE INDEX uq_table_label_per_area_ci ON public.table_occupancy USING btree (restaurant_id, area_id, lower(table_label));

CREATE UNIQUE INDEX uq_table_number_per_area ON public.table_occupancy USING btree (restaurant_id, area_id, table_number);

CREATE UNIQUE INDEX uq_table_number_per_restaurant ON public.table_occupancy USING btree (restaurant_id, table_number);

CREATE UNIQUE INDEX weather_integration_pkey ON public.weather_integration USING btree (id);

CREATE INDEX weather_integration_restaurant_date2_idx ON public.weather_integration USING btree (restaurant_id, date);

CREATE INDEX weather_integration_restaurant_date_idx ON public.weather_integration USING btree (restaurant_id, date);

CREATE UNIQUE INDEX weather_integration_restaurant_date_unique ON public.weather_integration USING btree (restaurant_id, date);

CREATE UNIQUE INDEX customers_restaurant_email_uidx ON public.customers USING btree (restaurant_id, lower((email)::text)) WHERE ((restaurant_id IS NOT NULL) AND (email IS NOT NULL) AND (length(btrim((email)::text)) > 0) AND (lower((email)::text) !~~ 'noemail+%@example.com'::text));

CREATE INDEX restaurant_member_invites_restaurant_id_idx ON public.restaurant_member_invites USING btree (restaurant_id);

CREATE UNIQUE INDEX restaurant_settings_pkey ON public.restaurant_settings USING btree (id);

CREATE UNIQUE INDEX user_settings_pkey ON public.user_settings USING btree (auth_user_id);

alter table "public"."ai_action_drafts" add constraint "ai_action_drafts_pkey" PRIMARY KEY using index "ai_action_drafts_pkey";

alter table "public"."ai_alerts_log" add constraint "ai_alerts_log_pkey" PRIMARY KEY using index "ai_alerts_log_pkey";

alter table "public"."ai_docs" add constraint "ai_docs_pkey" PRIMARY KEY using index "ai_docs_pkey";

alter table "public"."ai_embeddings" add constraint "ai_embeddings_pkey" PRIMARY KEY using index "ai_embeddings_pkey";

alter table "public"."ai_retrain_state" add constraint "ai_retrain_state_pkey" PRIMARY KEY using index "ai_retrain_state_pkey";

alter table "public"."analytics_daily_summary" add constraint "analytics_daily_summary_pkey" PRIMARY KEY using index "analytics_daily_summary_pkey";

alter table "public"."analytics_predictions" add constraint "analytics_predictions_pkey" PRIMARY KEY using index "analytics_predictions_pkey";

alter table "public"."analytics_snapshots" add constraint "analytics_snapshots_pkey" PRIMARY KEY using index "analytics_snapshots_pkey";

alter table "public"."cockpit_anomaly_alerts" add constraint "cockpit_anomaly_alerts_pkey" PRIMARY KEY using index "cockpit_anomaly_alerts_pkey";

alter table "public"."cockpit_hourly_snapshots" add constraint "cockpit_hourly_snapshots_pkey" PRIMARY KEY using index "cockpit_hourly_snapshots_pkey";

alter table "public"."cockpit_table_performance" add constraint "cockpit_table_performance_pkey" PRIMARY KEY using index "cockpit_table_performance_pkey";

alter table "public"."day_schedules" add constraint "day_schedules_pkey" PRIMARY KEY using index "day_schedules_pkey";

alter table "public"."director_notifications_log" add constraint "director_notifications_log_pkey" PRIMARY KEY using index "director_notifications_log_pkey";

alter table "public"."menu_items" add constraint "menu_items_pkey" PRIMARY KEY using index "menu_items_pkey";

alter table "public"."ops_departments" add constraint "ops_departments_pkey" PRIMARY KEY using index "ops_departments_pkey";

alter table "public"."ops_role_area_rules" add constraint "ops_role_area_rules_pkey" PRIMARY KEY using index "ops_role_area_rules_pkey";

alter table "public"."ops_roles" add constraint "ops_roles_pkey" PRIMARY KEY using index "ops_roles_pkey";

alter table "public"."ops_service_order_deliveries" add constraint "ops_service_order_deliveries_pkey" PRIMARY KEY using index "ops_service_order_deliveries_pkey";

alter table "public"."ops_service_orders" add constraint "ops_service_orders_pkey" PRIMARY KEY using index "ops_service_orders_pkey";

alter table "public"."playbook_rules" add constraint "playbook_rules_pkey" PRIMARY KEY using index "playbook_rules_pkey";

alter table "public"."pos_table_state" add constraint "pos_table_state_pkey" PRIMARY KEY using index "pos_table_state_pkey";

alter table "public"."restaurant_ai_config" add constraint "restaurant_ai_config_pkey" PRIMARY KEY using index "restaurant_ai_config_pkey";

alter table "public"."restaurant_hours" add constraint "restaurant_hours_pkey" PRIMARY KEY using index "restaurant_hours_pkey";

alter table "public"."retraining_jobs" add constraint "retraining_jobs_pkey" PRIMARY KEY using index "retraining_jobs_pkey";

alter table "public"."service_shift_assignments" add constraint "service_shift_assignments_pkey" PRIMARY KEY using index "service_shift_assignments_pkey";

alter table "public"."service_shift_checkins" add constraint "service_shift_checkins_pkey" PRIMARY KEY using index "service_shift_checkins_pkey";

alter table "public"."shift_briefings" add constraint "shift_briefings_pkey" PRIMARY KEY using index "shift_briefings_pkey";

alter table "public"."shift_debriefs" add constraint "shift_debriefs_pkey" PRIMARY KEY using index "shift_debriefs_pkey";

alter table "public"."staff_absences" add constraint "staff_absences_pkey" PRIMARY KEY using index "staff_absences_pkey";

alter table "public"."staff_allocation" add constraint "staff_allocation_pkey" PRIMARY KEY using index "staff_allocation_pkey";

alter table "public"."staff_people" add constraint "staff_people_pkey" PRIMARY KEY using index "staff_people_pkey";

alter table "public"."table_performance" add constraint "table_performance_pkey" PRIMARY KEY using index "table_performance_pkey";

alter table "public"."table_positions" add constraint "table_positions_pkey" PRIMARY KEY using index "table_positions_pkey";

alter table "public"."telegram_logs" add constraint "telegram_logs_pkey" PRIMARY KEY using index "telegram_logs_pkey";

alter table "public"."telegram_users" add constraint "telegram_users_pkey" PRIMARY KEY using index "telegram_users_pkey";

alter table "public"."weather_integration" add constraint "weather_integration_pkey" PRIMARY KEY using index "weather_integration_pkey";

alter table "public"."restaurant_settings" add constraint "restaurant_settings_pkey" PRIMARY KEY using index "restaurant_settings_pkey";

alter table "public"."user_settings" add constraint "user_settings_pkey" PRIMARY KEY using index "user_settings_pkey";

alter table "public"."ai_alerts_log" add constraint "ai_alerts_log_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) not valid;

alter table "public"."ai_alerts_log" validate constraint "ai_alerts_log_restaurant_id_fkey";

alter table "public"."ai_embeddings" add constraint "ai_embeddings_doc_id_fkey" FOREIGN KEY (doc_id) REFERENCES public.ai_docs(id) ON DELETE CASCADE not valid;

alter table "public"."ai_embeddings" validate constraint "ai_embeddings_doc_id_fkey";

alter table "public"."analytics_predictions" add constraint "analytics_predictions_restaurant_id_prediction_date_key" UNIQUE using index "analytics_predictions_restaurant_id_prediction_date_key";

alter table "public"."analytics_snapshots" add constraint "analytics_snapshots_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) not valid;

alter table "public"."analytics_snapshots" validate constraint "analytics_snapshots_restaurant_id_fkey";

alter table "public"."cockpit_hourly_snapshots" add constraint "cockpit_hourly_snapshots_restaurant_id_snapshot_date_snapsh_key" UNIQUE using index "cockpit_hourly_snapshots_restaurant_id_snapshot_date_snapsh_key";

alter table "public"."cockpit_table_performance" add constraint "cockpit_table_performance_restaurant_id_table_id_key" UNIQUE using index "cockpit_table_performance_restaurant_id_table_id_key";

alter table "public"."customers" add constraint "customers_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."customers" validate constraint "customers_auth_user_id_fkey";

alter table "public"."customers" add constraint "customers_email_key" UNIQUE using index "customers_email_key";

alter table "public"."customers" add constraint "customers_gender_check" CHECK (((gender IS NULL) OR (lower(gender) = ANY (ARRAY['m'::text, 'f'::text, 'u'::text, 'male'::text, 'female'::text, 'other'::text, 'unknown'::text, 'unspecified'::text, 'non_binary'::text, 'prefer_not_to_say'::text])))) not valid;

alter table "public"."customers" validate constraint "customers_gender_check";

alter table "public"."day_schedules" add constraint "day_schedules_day_of_week_key" UNIQUE using index "day_schedules_day_of_week_key";

alter table "public"."messages_whatsapp" add constraint "messages_whatsapp_direction_check" CHECK ((direction = ANY (ARRAY['outbound'::text, 'inbound'::text]))) not valid;

alter table "public"."messages_whatsapp" validate constraint "messages_whatsapp_direction_check";

alter table "public"."messages_whatsapp" add constraint "messages_whatsapp_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES public.reservations(id) ON DELETE SET NULL not valid;

alter table "public"."messages_whatsapp" validate constraint "messages_whatsapp_reservation_id_fkey";

alter table "public"."messages_whatsapp" add constraint "messages_whatsapp_restaurant_fk" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."messages_whatsapp" validate constraint "messages_whatsapp_restaurant_fk";

alter table "public"."messages_whatsapp" add constraint "messages_whatsapp_restaurant_id_required" CHECK ((restaurant_id IS NOT NULL)) NOT VALID not valid;

alter table "public"."messages_whatsapp" validate constraint "messages_whatsapp_restaurant_id_required";

alter table "public"."notification_logs" add constraint "notification_logs_notification_method_check" CHECK ((notification_method = ANY (ARRAY['telegram'::text, 'whatsapp'::text, 'email'::text]))) not valid;

alter table "public"."notification_logs" validate constraint "notification_logs_notification_method_check";

alter table "public"."notification_logs" add constraint "notification_logs_reservation_id_fkey" FOREIGN KEY (reservation_id) REFERENCES public.reservations(id) ON DELETE CASCADE not valid;

alter table "public"."notification_logs" validate constraint "notification_logs_reservation_id_fkey";

alter table "public"."ops_departments" add constraint "ops_departments_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."ops_departments" validate constraint "ops_departments_restaurant_id_fkey";

alter table "public"."ops_departments" add constraint "ops_departments_restaurant_id_name_key" UNIQUE using index "ops_departments_restaurant_id_name_key";

alter table "public"."ops_memory_items" add constraint "ops_memory_items_kind_check" CHECK (((kind = ANY (ARRAY['briefing'::text, 'debrief'::text])) OR (kind = 'shift_opened'::text))) not valid;

alter table "public"."ops_memory_items" validate constraint "ops_memory_items_kind_check";

alter table "public"."ops_role_area_rules" add constraint "ops_role_area_rules_mode_check" CHECK ((mode = ANY (ARRAY['ANY'::text, 'ONLY_LIST'::text]))) not valid;

alter table "public"."ops_role_area_rules" validate constraint "ops_role_area_rules_mode_check";

alter table "public"."ops_role_area_rules" add constraint "ops_role_area_rules_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."ops_role_area_rules" validate constraint "ops_role_area_rules_restaurant_id_fkey";

alter table "public"."ops_role_area_rules" add constraint "ops_role_area_rules_role_id_fkey" FOREIGN KEY (role_id) REFERENCES public.ops_roles(id) ON DELETE CASCADE not valid;

alter table "public"."ops_role_area_rules" validate constraint "ops_role_area_rules_role_id_fkey";

alter table "public"."ops_role_area_rules" add constraint "ops_role_area_rules_role_id_key" UNIQUE using index "ops_role_area_rules_role_id_key";

alter table "public"."ops_roles" add constraint "ops_roles_department_id_fkey" FOREIGN KEY (department_id) REFERENCES public.ops_departments(id) ON DELETE SET NULL not valid;

alter table "public"."ops_roles" validate constraint "ops_roles_department_id_fkey";

alter table "public"."ops_roles" add constraint "ops_roles_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."ops_roles" validate constraint "ops_roles_restaurant_id_fkey";

alter table "public"."ops_roles" add constraint "ops_roles_restaurant_id_name_key" UNIQUE using index "ops_roles_restaurant_id_name_key";

alter table "public"."ops_service_order_deliveries" add constraint "ops_service_order_deliveries_order_id_fkey" FOREIGN KEY (order_id) REFERENCES public.ops_service_orders(id) ON DELETE CASCADE not valid;

alter table "public"."ops_service_order_deliveries" validate constraint "ops_service_order_deliveries_order_id_fkey";

alter table "public"."ops_service_order_deliveries" add constraint "ops_service_order_deliveries_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."ops_service_order_deliveries" validate constraint "ops_service_order_deliveries_restaurant_id_fkey";

alter table "public"."ops_service_order_deliveries" add constraint "ops_service_order_deliveries_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES public.staff_people(id) ON DELETE SET NULL not valid;

alter table "public"."ops_service_order_deliveries" validate constraint "ops_service_order_deliveries_staff_id_fkey";

alter table "public"."ops_service_order_deliveries" add constraint "ops_service_order_deliveries_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'opened'::text, 'sent_manual'::text, 'failed'::text]))) not valid;

alter table "public"."ops_service_order_deliveries" validate constraint "ops_service_order_deliveries_status_check";

alter table "public"."ops_service_orders" add constraint "ops_service_orders_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."ops_service_orders" validate constraint "ops_service_orders_restaurant_id_fkey";

alter table "public"."playbook_rules" add constraint "playbook_rules_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."playbook_rules" validate constraint "playbook_rules_restaurant_id_fkey";

alter table "public"."pos_table_state" add constraint "pos_table_state_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."pos_table_state" validate constraint "pos_table_state_restaurant_id_fkey";

alter table "public"."pos_table_state" add constraint "pos_table_state_table_id_fkey" FOREIGN KEY (table_id) REFERENCES public.table_occupancy(id) ON DELETE CASCADE not valid;

alter table "public"."pos_table_state" validate constraint "pos_table_state_table_id_fkey";

alter table "public"."reservations" add constraint "reservations_area_id_fkey" FOREIGN KEY (area_id) REFERENCES public.restaurant_areas(id) ON DELETE SET NULL not valid;

alter table "public"."reservations" validate constraint "reservations_area_id_fkey";

alter table "public"."reservations" add constraint "reservations_notification_method_check" CHECK ((notification_method = ANY (ARRAY['telegram'::text, 'whatsapp'::text, 'email'::text]))) not valid;

alter table "public"."reservations" validate constraint "reservations_notification_method_check";

alter table "public"."reservations" add constraint "reservations_restaurant_id_required" CHECK ((restaurant_id IS NOT NULL)) NOT VALID not valid;

alter table "public"."reservations" validate constraint "reservations_restaurant_id_required";

alter table "public"."reservations" add constraint "reservations_status_check" CHECK ((status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'arriving'::text, 'completed'::text, 'cancelled'::text, 'waiting_list'::text]))) not valid;

alter table "public"."reservations" validate constraint "reservations_status_check";

alter table "public"."restaurant_ai_config" add constraint "restaurant_ai_config_minutes_check" CHECK ((((late_grace_min >= 1) AND (late_grace_min <= 180)) AND ((no_show_min >= 5) AND (no_show_min <= 240)) AND ((release_table_min >= 5) AND (release_table_min <= 240)) AND ((long_occ_min >= 30) AND (long_occ_min <= 400)))) not valid;

alter table "public"."restaurant_ai_config" validate constraint "restaurant_ai_config_minutes_check";

alter table "public"."restaurant_closures" add constraint "restaurant_closures_restaurant_id_date_key" UNIQUE using index "restaurant_closures_restaurant_id_date_key";

alter table "public"."restaurant_hours" add constraint "restaurant_hours_dow_check" CHECK (((dow >= 0) AND (dow <= 6))) not valid;

alter table "public"."restaurant_hours" validate constraint "restaurant_hours_dow_check";

alter table "public"."restaurant_hours" add constraint "restaurant_hours_restaurant_id_dow_key" UNIQUE using index "restaurant_hours_restaurant_id_dow_key";

alter table "public"."restaurant_hours" add constraint "restaurant_hours_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."restaurant_hours" validate constraint "restaurant_hours_restaurant_id_fkey";

alter table "public"."restaurant_member_invites" add constraint "restaurant_member_invites_token_key" UNIQUE using index "restaurant_member_invites_token_key";

alter table "public"."restaurant_members" add constraint "restaurant_members_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."restaurant_members" validate constraint "restaurant_members_auth_user_id_fkey";

alter table "public"."restaurant_members" add constraint "restaurant_members_restaurant_user_unique" UNIQUE using index "restaurant_members_restaurant_user_unique";

alter table "public"."restaurant_members" add constraint "restaurant_members_role_check" CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'manager'::text, 'staff'::text]))) not valid;

alter table "public"."restaurant_members" validate constraint "restaurant_members_role_check";

alter table "public"."restaurant_settings" add constraint "restaurant_settings_restaurant_fk" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."restaurant_settings" validate constraint "restaurant_settings_restaurant_fk";

alter table "public"."restaurant_settings" add constraint "restaurant_settings_restaurant_id_unique" UNIQUE using index "restaurant_settings_restaurant_id_unique";

alter table "public"."restaurants" add constraint "restaurants_slug_key" UNIQUE using index "restaurants_slug_key";

alter table "public"."retraining_jobs" add constraint "retraining_jobs_job_id_key" UNIQUE using index "retraining_jobs_job_id_key";

alter table "public"."retraining_jobs" add constraint "retraining_jobs_status_check" CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'completed'::text, 'failed'::text]))) not valid;

alter table "public"."retraining_jobs" validate constraint "retraining_jobs_status_check";

alter table "public"."service_shift_assignments" add constraint "service_shift_assignments_area_id_fkey" FOREIGN KEY (area_id) REFERENCES public.restaurant_areas(id) ON DELETE SET NULL not valid;

alter table "public"."service_shift_assignments" validate constraint "service_shift_assignments_area_id_fkey";

alter table "public"."service_shift_assignments" add constraint "service_shift_assignments_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."service_shift_assignments" validate constraint "service_shift_assignments_restaurant_id_fkey";

alter table "public"."service_shift_assignments" add constraint "service_shift_assignments_shift_id_fkey" FOREIGN KEY (shift_id) REFERENCES public.service_shifts(id) ON DELETE CASCADE not valid;

alter table "public"."service_shift_assignments" validate constraint "service_shift_assignments_shift_id_fkey";

alter table "public"."service_shift_assignments" add constraint "service_shift_assignments_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES public.staff_people(id) ON DELETE RESTRICT not valid;

alter table "public"."service_shift_assignments" validate constraint "service_shift_assignments_staff_id_fkey";

alter table "public"."service_shift_checkins" add constraint "service_shift_checkins_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."service_shift_checkins" validate constraint "service_shift_checkins_restaurant_id_fkey";

alter table "public"."service_shift_checkins" add constraint "service_shift_checkins_shift_id_fkey" FOREIGN KEY (shift_id) REFERENCES public.service_shifts(id) ON DELETE CASCADE not valid;

alter table "public"."service_shift_checkins" validate constraint "service_shift_checkins_shift_id_fkey";

alter table "public"."service_shift_checkins" add constraint "service_shift_checkins_shift_id_staff_id_key" UNIQUE using index "service_shift_checkins_shift_id_staff_id_key";

alter table "public"."service_shift_checkins" add constraint "service_shift_checkins_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES public.staff_people(id) ON DELETE CASCADE not valid;

alter table "public"."service_shift_checkins" validate constraint "service_shift_checkins_staff_id_fkey";

alter table "public"."service_shifts" add constraint "service_shifts_restaurant_id_service_date_key" UNIQUE using index "service_shifts_restaurant_id_service_date_key";

alter table "public"."shift_briefings" add constraint "shift_briefings_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."shift_briefings" validate constraint "shift_briefings_restaurant_id_fkey";

alter table "public"."shift_briefings" add constraint "shift_briefings_shift_id_fkey" FOREIGN KEY (shift_id) REFERENCES public.service_shifts(id) ON DELETE CASCADE not valid;

alter table "public"."shift_briefings" validate constraint "shift_briefings_shift_id_fkey";

alter table "public"."shift_debriefs" add constraint "shift_debriefs_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."shift_debriefs" validate constraint "shift_debriefs_restaurant_id_fkey";

alter table "public"."shift_debriefs" add constraint "shift_debriefs_shift_id_fkey" FOREIGN KEY (shift_id) REFERENCES public.service_shifts(id) ON DELETE CASCADE not valid;

alter table "public"."shift_debriefs" validate constraint "shift_debriefs_shift_id_fkey";

alter table "public"."staff_absences" add constraint "staff_absences_created_by_auth_user_id_fkey" FOREIGN KEY (created_by_auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL not valid;

alter table "public"."staff_absences" validate constraint "staff_absences_created_by_auth_user_id_fkey";

alter table "public"."staff_absences" add constraint "staff_absences_date_check" CHECK ((date_to >= date_from)) not valid;

alter table "public"."staff_absences" validate constraint "staff_absences_date_check";

alter table "public"."staff_absences" add constraint "staff_absences_kind_check" CHECK ((kind = ANY (ARRAY['rest'::text, 'sick'::text, 'vacation'::text, 'training'::text, 'other'::text]))) not valid;

alter table "public"."staff_absences" validate constraint "staff_absences_kind_check";

alter table "public"."staff_absences" add constraint "staff_absences_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."staff_absences" validate constraint "staff_absences_restaurant_id_fkey";

alter table "public"."staff_absences" add constraint "staff_absences_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES public.staff_people(id) ON DELETE CASCADE not valid;

alter table "public"."staff_absences" validate constraint "staff_absences_staff_id_fkey";

alter table "public"."staff_allocation" add constraint "staff_allocation_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) not valid;

alter table "public"."staff_allocation" validate constraint "staff_allocation_restaurant_id_fkey";

alter table "public"."staff_day_presets" add constraint "staff_day_presets_dept_id_fkey" FOREIGN KEY (dept_id) REFERENCES public.ops_departments(id) ON DELETE CASCADE not valid;

alter table "public"."staff_day_presets" validate constraint "staff_day_presets_dept_id_fkey";

alter table "public"."staff_people" add constraint "staff_people_department_id_fkey" FOREIGN KEY (department_id) REFERENCES public.ops_departments(id) ON DELETE SET NULL not valid;

alter table "public"."staff_people" validate constraint "staff_people_department_id_fkey";

alter table "public"."staff_people" add constraint "staff_people_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."staff_people" validate constraint "staff_people_restaurant_id_fkey";

alter table "public"."staff_people" add constraint "staff_people_role_id_fkey" FOREIGN KEY (role_id) REFERENCES public.ops_roles(id) ON DELETE SET NULL not valid;

alter table "public"."staff_people" validate constraint "staff_people_role_id_fkey";

alter table "public"."table_occupancy" add constraint "table_occupancy_area_id_fkey" FOREIGN KEY (area_id) REFERENCES public.restaurant_areas(id) ON DELETE CASCADE not valid;

alter table "public"."table_occupancy" validate constraint "table_occupancy_area_id_fkey";

alter table "public"."table_occupancy" add constraint "table_occupancy_current_reservation_id_fkey" FOREIGN KEY (current_reservation_id) REFERENCES public.reservations(id) ON DELETE SET NULL not valid;

alter table "public"."table_occupancy" validate constraint "table_occupancy_current_reservation_id_fkey";

alter table "public"."table_occupancy" add constraint "table_occupancy_h_positive" CHECK ((h > 0)) not valid;

alter table "public"."table_occupancy" validate constraint "table_occupancy_h_positive";

alter table "public"."table_occupancy" add constraint "table_occupancy_w_positive" CHECK ((w > 0)) not valid;

alter table "public"."table_occupancy" validate constraint "table_occupancy_w_positive";

alter table "public"."table_performance" add constraint "table_performance_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) not valid;

alter table "public"."table_performance" validate constraint "table_performance_restaurant_id_fkey";

alter table "public"."table_positions" add constraint "unique_table_position" UNIQUE using index "unique_table_position";

alter table "public"."telegram_logs" add constraint "telegram_logs_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."telegram_logs" validate constraint "telegram_logs_restaurant_id_fkey";

alter table "public"."telegram_logs" add constraint "telegram_logs_update_id_key" UNIQUE using index "telegram_logs_update_id_key";

alter table "public"."telegram_users" add constraint "telegram_users_registration_code_key" UNIQUE using index "telegram_users_registration_code_key";

alter table "public"."telegram_users" add constraint "telegram_users_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) ON DELETE CASCADE not valid;

alter table "public"."telegram_users" validate constraint "telegram_users_restaurant_id_fkey";

alter table "public"."telegram_webhook_logs" add constraint "telegram_webhook_logs_update_id_key" UNIQUE using index "telegram_webhook_logs_update_id_key";

alter table "public"."user_settings" add constraint "user_settings_active_restaurant_id_fkey" FOREIGN KEY (active_restaurant_id) REFERENCES public.restaurants(id) ON DELETE SET NULL not valid;

alter table "public"."user_settings" validate constraint "user_settings_active_restaurant_id_fkey";

alter table "public"."user_settings" add constraint "user_settings_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE not valid;

alter table "public"."user_settings" validate constraint "user_settings_auth_user_id_fkey";

alter table "public"."weather_integration" add constraint "weather_integration_restaurant_date_unique" UNIQUE using index "weather_integration_restaurant_date_unique";

alter table "public"."weather_integration" add constraint "weather_integration_restaurant_id_fkey" FOREIGN KEY (restaurant_id) REFERENCES public.restaurants(id) not valid;

alter table "public"."weather_integration" validate constraint "weather_integration_restaurant_id_fkey";

alter table "public"."event_inquiries" add constraint "event_inquiries_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'confirmed'::text, 'cancelled'::text, 'closed'::text]))) not valid;

alter table "public"."event_inquiries" validate constraint "event_inquiries_status_check";

alter table "public"."messages_whatsapp" add constraint "messages_whatsapp_status_check" CHECK ((status = ANY (ARRAY['queued'::text, 'sent'::text, 'delivered'::text, 'read'::text, 'failed'::text]))) not valid;

alter table "public"."messages_whatsapp" validate constraint "messages_whatsapp_status_check";

alter table "public"."notification_logs" add constraint "notification_logs_status_check" CHECK ((status = ANY (ARRAY['sent'::text, 'failed'::text, 'pending'::text]))) not valid;

alter table "public"."notification_logs" validate constraint "notification_logs_status_check";

alter table "public"."ops_director_cards" add constraint "ops_director_cards_status_check" CHECK ((status = ANY (ARRAY['open'::text, 'ack'::text, 'todo'::text, 'pending'::text, 'done'::text, 'dismissed'::text]))) not valid;

alter table "public"."ops_director_cards" validate constraint "ops_director_cards_status_check";

alter table "public"."table_events" add constraint "table_events_table_id_fkey" FOREIGN KEY (table_id) REFERENCES public.table_occupancy(id) ON DELETE CASCADE not valid;

alter table "public"."table_events" validate constraint "table_events_table_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.create_default_restaurant_settings()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
end $function$
;

CREATE OR REPLACE FUNCTION public.create_restaurant_and_assign_owner(p_name text, p_slug text, p_default_language text DEFAULT 'it'::text, p_timezone text DEFAULT 'Europe/Rome'::text)
 RETURNS public.restaurants
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.current_restaurant_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE
AS $function$
  SELECT (
    current_setting('request.jwt.claims', true)::json
    ->> 'restaurant_id'
  )::uuid
$function$
;

CREATE OR REPLACE FUNCTION public.is_restaurant_admin(p_restaurant_id uuid, p_uid uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.restaurant_members rm
    where rm.restaurant_id = p_restaurant_id
      and (rm.user_id = p_uid or rm.auth_user_id = p_uid)
      and rm.role in ('owner','admin')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_restaurant_admin_v2(rid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.restaurant_members m
    where m.restaurant_id = rid
      and (m.user_id = auth.uid() or m.auth_user_id = auth.uid())
      and m.role in ('owner','admin')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_restaurant_member_v2(rid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.restaurant_members m
    where m.restaurant_id = rid
      and (m.user_id = auth.uid() or m.auth_user_id = auth.uid())
  );
$function$
;

CREATE OR REPLACE FUNCTION public.match_ai_docs(query_embedding public.vector, match_threshold double precision, match_count integer)
 RETURNS TABLE(id bigint, title text, content text, similarity double precision)
 LANGUAGE sql
 STABLE
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.ops_director_runtime_upsert(p_restaurant_id uuid, p_runtime jsonb)
 RETURNS void
 LANGUAGE sql
AS $function$
  insert into public.ops_director_state (restaurant_id, state_json)
  values (p_restaurant_id, jsonb_build_object('runtime', p_runtime))
  on conflict (restaurant_id)
  do update set state_json =
    jsonb_set(coalesce(public.ops_director_state.state_json, '{}'::jsonb),
              '{runtime}', p_runtime, true);
$function$
;

CREATE OR REPLACE FUNCTION public.ops_director_state_touch_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at := now();
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.ops_requeue_stuck_audio_jobs(p_minutes integer DEFAULT 10)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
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
$function$
;

create or replace view "public"."ops_shift_summary" as  SELECT restaurant_id,
    service_date,
    id AS shift_id,
    expected_pax,
    peak_start,
    peak_end,
    ( SELECT count(*) AS count
           FROM public.service_shift_assignments a
          WHERE (a.shift_id = ss.id)) AS planned_assignments,
    ( SELECT count(*) AS count
           FROM public.service_shift_checkins c
          WHERE ((c.shift_id = ss.id) AND (c.check_out_at IS NULL))) AS present_staff,
    ( SELECT max(b.created_at) AS max
           FROM public.shift_briefings b
          WHERE (b.shift_id = ss.id)) AS last_briefing_at,
    ( SELECT max(d.created_at) AS max
           FROM public.shift_debriefs d
          WHERE (d.shift_id = ss.id)) AS last_debrief_at
   FROM public.service_shifts ss;


create or replace view "public"."reservations_effective" as  WITH norm AS (
         SELECT r.id,
            r.name,
            r.phone,
            r.date,
            r."time",
            r.pax,
            r.status,
            r.special_requests,
            r.created_at,
            r.email,
            r.guests_adults,
            r.guests_children,
            r.area,
            r.overbooking_status,
            r.table_number,
            r.check_in_at,
            r.check_out_at,
            r.notes,
            r.adults,
            r.children,
            r.qr_url,
            r.meta,
            r.source,
            r.restaurant_id,
            r.qr_image_url,
            r.customer_id,
            r.area_id,
            r.notification_method,
            r.notification_sent_at,
            r.notification_error,
            r.checked_in_at,
            r.checked_in_by_telegram_user_id,
            r.updated_at,
                CASE
                    WHEN (r.date ~ '^\d{4}-\d{2}-\d{2}$'::text) THEN (r.date)::date
                    ELSE NULL::date
                END AS date_d,
                CASE
                    WHEN (r."time" ~ '^\d{2}:\d{2}$'::text) THEN (r."time")::time without time zone
                    ELSE NULL::time without time zone
                END AS time_t
           FROM public.reservations r
        ), sched AS (
         SELECT n.id,
            n.name,
            n.phone,
            n.date,
            n."time",
            n.pax,
            n.status,
            n.special_requests,
            n.created_at,
            n.email,
            n.guests_adults,
            n.guests_children,
            n.area,
            n.overbooking_status,
            n.table_number,
            n.check_in_at,
            n.check_out_at,
            n.notes,
            n.adults,
            n.children,
            n.qr_url,
            n.meta,
            n.source,
            n.restaurant_id,
            n.qr_image_url,
            n.customer_id,
            n.area_id,
            n.notification_method,
            n.notification_sent_at,
            n.notification_error,
            n.checked_in_at,
            n.checked_in_by_telegram_user_id,
            n.updated_at,
            n.date_d,
            n.time_t,
                CASE
                    WHEN ((n.date_d IS NOT NULL) AND (n.time_t IS NOT NULL)) THEN ((n.date_d)::timestamp without time zone + (n.time_t)::interval)
                    ELSE NULL::timestamp without time zone
                END AS sched_ts
           FROM norm n
        )
 SELECT id,
    name,
    phone,
    date,
    "time",
    pax,
    status,
    special_requests,
    created_at,
    email,
    guests_adults,
    guests_children,
    area,
    overbooking_status,
    table_number,
    check_in_at,
    check_out_at,
    notes,
    adults,
    children,
    qr_url,
    meta,
    source,
    restaurant_id,
    qr_image_url,
    customer_id,
    area_id,
    notification_method,
    notification_sent_at,
    notification_error,
    checked_in_at,
    checked_in_by_telegram_user_id,
    updated_at,
    date_d,
    time_t,
    sched_ts,
        CASE
            WHEN (status = ANY (ARRAY['cancelled'::text, 'completed'::text, 'waiting_list'::text])) THEN status
            WHEN ((status = 'confirmed'::text) AND (table_number IS NOT NULL)) THEN 'assigned'::text
            ELSE status
        END AS stage,
        CASE
            WHEN (status = ANY (ARRAY['cancelled'::text, 'completed'::text, 'waiting_list'::text])) THEN status
            WHEN ((status = 'confirmed'::text) AND (sched_ts IS NOT NULL) AND (date_d = CURRENT_DATE) AND (((EXTRACT(epoch FROM (((now() AT TIME ZONE 'Europe/Rome'::text))::timestamp with time zone - (sched_ts AT TIME ZONE 'Europe/Rome'::text))) / (60)::numeric) >= ('-15'::integer)::numeric) AND ((EXTRACT(epoch FROM (((now() AT TIME ZONE 'Europe/Rome'::text))::timestamp with time zone - (sched_ts AT TIME ZONE 'Europe/Rome'::text))) / (60)::numeric) <= (10)::numeric))) THEN 'arriving'::text
            WHEN ((status = 'confirmed'::text) AND (table_number IS NOT NULL)) THEN 'assigned'::text
            ELSE status
        END AS effective_status,
        CASE
            WHEN ((sched_ts IS NOT NULL) AND (date_d = CURRENT_DATE)) THEN (round((EXTRACT(epoch FROM (((now() AT TIME ZONE 'Europe/Rome'::text))::timestamp with time zone - (sched_ts AT TIME ZONE 'Europe/Rome'::text))) / (60)::numeric)))::integer
            ELSE NULL::integer
        END AS minutes_from_time
   FROM sched s;


CREATE OR REPLACE FUNCTION public.reset_table_occupancy()
 RETURNS void
 LANGUAGE plpgsql
AS $function$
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
$function$
;

create or replace view "public"."restaurant_tables" as  SELECT o.id,
    o.restaurant_id,
    o.area_id,
    COALESCE(a.name, ''::text) AS area,
    a.name AS area_name,
    o.table_number,
    o.table_label,
    o.status,
    o.capacity,
    o.guests_count,
    o.current_reservation_id,
    o.check_in_time,
    o.estimated_check_out,
    o.actual_check_out,
    o.fully_seated,
    o.fully_seated_at,
    o.x,
    o.y,
    o.w,
    o.h,
    o.rotation,
    o.shape,
    o.locked,
    o.created_at,
    o.updated_at
   FROM (public.table_occupancy o
     LEFT JOIN public.restaurant_areas a ON ((a.id = o.area_id)));


CREATE OR REPLACE FUNCTION public.set_current_restaurant(restaurant_id_param uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
BEGIN
  PERFORM set_config('app.current_restaurant_id', restaurant_id_param::text, false);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_table_events_restaurant_id()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.restaurant_id is null then
    select o.restaurant_id into new.restaurant_id
    from public.table_occupancy o
    where o.id = new.table_id;
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.sync_reservation_from_occupancy()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.sync_restaurant_members_user_ids()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if new.user_id is null and new.auth_user_id is not null then
    new.user_id := new.auth_user_id;
  end if;

  if new.auth_user_id is null and new.user_id is not null then
    new.auth_user_id := new.user_id;
  end if;

  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.update_telegram_bots_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.is_restaurant_member(rid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
  select public.is_restaurant_member(rid, auth.uid());
$function$
;

CREATE OR REPLACE FUNCTION public.ops_claim_audio_job(p_restaurant_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, restaurant_id uuid, shift_id uuid, kind text, lang text, audio_object_path text, status text, target_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.set_active_restaurant(p_restaurant_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$
;

grant delete on table "public"."ai_action_drafts" to "anon";

grant insert on table "public"."ai_action_drafts" to "anon";

grant references on table "public"."ai_action_drafts" to "anon";

grant select on table "public"."ai_action_drafts" to "anon";

grant trigger on table "public"."ai_action_drafts" to "anon";

grant truncate on table "public"."ai_action_drafts" to "anon";

grant update on table "public"."ai_action_drafts" to "anon";

grant delete on table "public"."ai_action_drafts" to "authenticated";

grant insert on table "public"."ai_action_drafts" to "authenticated";

grant references on table "public"."ai_action_drafts" to "authenticated";

grant select on table "public"."ai_action_drafts" to "authenticated";

grant trigger on table "public"."ai_action_drafts" to "authenticated";

grant truncate on table "public"."ai_action_drafts" to "authenticated";

grant update on table "public"."ai_action_drafts" to "authenticated";

grant delete on table "public"."ai_action_drafts" to "service_role";

grant insert on table "public"."ai_action_drafts" to "service_role";

grant references on table "public"."ai_action_drafts" to "service_role";

grant select on table "public"."ai_action_drafts" to "service_role";

grant trigger on table "public"."ai_action_drafts" to "service_role";

grant truncate on table "public"."ai_action_drafts" to "service_role";

grant update on table "public"."ai_action_drafts" to "service_role";

grant delete on table "public"."ai_alerts_log" to "anon";

grant insert on table "public"."ai_alerts_log" to "anon";

grant references on table "public"."ai_alerts_log" to "anon";

grant select on table "public"."ai_alerts_log" to "anon";

grant trigger on table "public"."ai_alerts_log" to "anon";

grant truncate on table "public"."ai_alerts_log" to "anon";

grant update on table "public"."ai_alerts_log" to "anon";

grant delete on table "public"."ai_alerts_log" to "authenticated";

grant insert on table "public"."ai_alerts_log" to "authenticated";

grant references on table "public"."ai_alerts_log" to "authenticated";

grant select on table "public"."ai_alerts_log" to "authenticated";

grant trigger on table "public"."ai_alerts_log" to "authenticated";

grant truncate on table "public"."ai_alerts_log" to "authenticated";

grant update on table "public"."ai_alerts_log" to "authenticated";

grant delete on table "public"."ai_alerts_log" to "service_role";

grant insert on table "public"."ai_alerts_log" to "service_role";

grant references on table "public"."ai_alerts_log" to "service_role";

grant select on table "public"."ai_alerts_log" to "service_role";

grant trigger on table "public"."ai_alerts_log" to "service_role";

grant truncate on table "public"."ai_alerts_log" to "service_role";

grant update on table "public"."ai_alerts_log" to "service_role";

grant delete on table "public"."ai_docs" to "anon";

grant insert on table "public"."ai_docs" to "anon";

grant references on table "public"."ai_docs" to "anon";

grant select on table "public"."ai_docs" to "anon";

grant trigger on table "public"."ai_docs" to "anon";

grant truncate on table "public"."ai_docs" to "anon";

grant update on table "public"."ai_docs" to "anon";

grant delete on table "public"."ai_docs" to "authenticated";

grant insert on table "public"."ai_docs" to "authenticated";

grant references on table "public"."ai_docs" to "authenticated";

grant select on table "public"."ai_docs" to "authenticated";

grant trigger on table "public"."ai_docs" to "authenticated";

grant truncate on table "public"."ai_docs" to "authenticated";

grant update on table "public"."ai_docs" to "authenticated";

grant delete on table "public"."ai_docs" to "service_role";

grant insert on table "public"."ai_docs" to "service_role";

grant references on table "public"."ai_docs" to "service_role";

grant select on table "public"."ai_docs" to "service_role";

grant trigger on table "public"."ai_docs" to "service_role";

grant truncate on table "public"."ai_docs" to "service_role";

grant update on table "public"."ai_docs" to "service_role";

grant delete on table "public"."ai_embeddings" to "anon";

grant insert on table "public"."ai_embeddings" to "anon";

grant references on table "public"."ai_embeddings" to "anon";

grant select on table "public"."ai_embeddings" to "anon";

grant trigger on table "public"."ai_embeddings" to "anon";

grant truncate on table "public"."ai_embeddings" to "anon";

grant update on table "public"."ai_embeddings" to "anon";

grant delete on table "public"."ai_embeddings" to "authenticated";

grant insert on table "public"."ai_embeddings" to "authenticated";

grant references on table "public"."ai_embeddings" to "authenticated";

grant select on table "public"."ai_embeddings" to "authenticated";

grant trigger on table "public"."ai_embeddings" to "authenticated";

grant truncate on table "public"."ai_embeddings" to "authenticated";

grant update on table "public"."ai_embeddings" to "authenticated";

grant delete on table "public"."ai_embeddings" to "service_role";

grant insert on table "public"."ai_embeddings" to "service_role";

grant references on table "public"."ai_embeddings" to "service_role";

grant select on table "public"."ai_embeddings" to "service_role";

grant trigger on table "public"."ai_embeddings" to "service_role";

grant truncate on table "public"."ai_embeddings" to "service_role";

grant update on table "public"."ai_embeddings" to "service_role";

grant delete on table "public"."ai_retrain_state" to "anon";

grant insert on table "public"."ai_retrain_state" to "anon";

grant references on table "public"."ai_retrain_state" to "anon";

grant select on table "public"."ai_retrain_state" to "anon";

grant trigger on table "public"."ai_retrain_state" to "anon";

grant truncate on table "public"."ai_retrain_state" to "anon";

grant update on table "public"."ai_retrain_state" to "anon";

grant delete on table "public"."ai_retrain_state" to "authenticated";

grant insert on table "public"."ai_retrain_state" to "authenticated";

grant references on table "public"."ai_retrain_state" to "authenticated";

grant select on table "public"."ai_retrain_state" to "authenticated";

grant trigger on table "public"."ai_retrain_state" to "authenticated";

grant truncate on table "public"."ai_retrain_state" to "authenticated";

grant update on table "public"."ai_retrain_state" to "authenticated";

grant delete on table "public"."ai_retrain_state" to "service_role";

grant insert on table "public"."ai_retrain_state" to "service_role";

grant references on table "public"."ai_retrain_state" to "service_role";

grant select on table "public"."ai_retrain_state" to "service_role";

grant trigger on table "public"."ai_retrain_state" to "service_role";

grant truncate on table "public"."ai_retrain_state" to "service_role";

grant update on table "public"."ai_retrain_state" to "service_role";

grant delete on table "public"."analytics_daily_summary" to "anon";

grant insert on table "public"."analytics_daily_summary" to "anon";

grant references on table "public"."analytics_daily_summary" to "anon";

grant select on table "public"."analytics_daily_summary" to "anon";

grant trigger on table "public"."analytics_daily_summary" to "anon";

grant truncate on table "public"."analytics_daily_summary" to "anon";

grant update on table "public"."analytics_daily_summary" to "anon";

grant delete on table "public"."analytics_daily_summary" to "authenticated";

grant insert on table "public"."analytics_daily_summary" to "authenticated";

grant references on table "public"."analytics_daily_summary" to "authenticated";

grant select on table "public"."analytics_daily_summary" to "authenticated";

grant trigger on table "public"."analytics_daily_summary" to "authenticated";

grant truncate on table "public"."analytics_daily_summary" to "authenticated";

grant update on table "public"."analytics_daily_summary" to "authenticated";

grant delete on table "public"."analytics_daily_summary" to "service_role";

grant insert on table "public"."analytics_daily_summary" to "service_role";

grant references on table "public"."analytics_daily_summary" to "service_role";

grant select on table "public"."analytics_daily_summary" to "service_role";

grant trigger on table "public"."analytics_daily_summary" to "service_role";

grant truncate on table "public"."analytics_daily_summary" to "service_role";

grant update on table "public"."analytics_daily_summary" to "service_role";

grant delete on table "public"."analytics_predictions" to "anon";

grant insert on table "public"."analytics_predictions" to "anon";

grant references on table "public"."analytics_predictions" to "anon";

grant select on table "public"."analytics_predictions" to "anon";

grant trigger on table "public"."analytics_predictions" to "anon";

grant truncate on table "public"."analytics_predictions" to "anon";

grant update on table "public"."analytics_predictions" to "anon";

grant delete on table "public"."analytics_predictions" to "authenticated";

grant insert on table "public"."analytics_predictions" to "authenticated";

grant references on table "public"."analytics_predictions" to "authenticated";

grant select on table "public"."analytics_predictions" to "authenticated";

grant trigger on table "public"."analytics_predictions" to "authenticated";

grant truncate on table "public"."analytics_predictions" to "authenticated";

grant update on table "public"."analytics_predictions" to "authenticated";

grant delete on table "public"."analytics_predictions" to "service_role";

grant insert on table "public"."analytics_predictions" to "service_role";

grant references on table "public"."analytics_predictions" to "service_role";

grant select on table "public"."analytics_predictions" to "service_role";

grant trigger on table "public"."analytics_predictions" to "service_role";

grant truncate on table "public"."analytics_predictions" to "service_role";

grant update on table "public"."analytics_predictions" to "service_role";

grant delete on table "public"."analytics_snapshots" to "anon";

grant insert on table "public"."analytics_snapshots" to "anon";

grant references on table "public"."analytics_snapshots" to "anon";

grant select on table "public"."analytics_snapshots" to "anon";

grant trigger on table "public"."analytics_snapshots" to "anon";

grant truncate on table "public"."analytics_snapshots" to "anon";

grant update on table "public"."analytics_snapshots" to "anon";

grant delete on table "public"."analytics_snapshots" to "authenticated";

grant insert on table "public"."analytics_snapshots" to "authenticated";

grant references on table "public"."analytics_snapshots" to "authenticated";

grant select on table "public"."analytics_snapshots" to "authenticated";

grant trigger on table "public"."analytics_snapshots" to "authenticated";

grant truncate on table "public"."analytics_snapshots" to "authenticated";

grant update on table "public"."analytics_snapshots" to "authenticated";

grant delete on table "public"."analytics_snapshots" to "service_role";

grant insert on table "public"."analytics_snapshots" to "service_role";

grant references on table "public"."analytics_snapshots" to "service_role";

grant select on table "public"."analytics_snapshots" to "service_role";

grant trigger on table "public"."analytics_snapshots" to "service_role";

grant truncate on table "public"."analytics_snapshots" to "service_role";

grant update on table "public"."analytics_snapshots" to "service_role";

grant delete on table "public"."cockpit_anomaly_alerts" to "anon";

grant insert on table "public"."cockpit_anomaly_alerts" to "anon";

grant references on table "public"."cockpit_anomaly_alerts" to "anon";

grant select on table "public"."cockpit_anomaly_alerts" to "anon";

grant trigger on table "public"."cockpit_anomaly_alerts" to "anon";

grant truncate on table "public"."cockpit_anomaly_alerts" to "anon";

grant update on table "public"."cockpit_anomaly_alerts" to "anon";

grant delete on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant insert on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant references on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant select on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant trigger on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant truncate on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant update on table "public"."cockpit_anomaly_alerts" to "authenticated";

grant delete on table "public"."cockpit_anomaly_alerts" to "service_role";

grant insert on table "public"."cockpit_anomaly_alerts" to "service_role";

grant references on table "public"."cockpit_anomaly_alerts" to "service_role";

grant select on table "public"."cockpit_anomaly_alerts" to "service_role";

grant trigger on table "public"."cockpit_anomaly_alerts" to "service_role";

grant truncate on table "public"."cockpit_anomaly_alerts" to "service_role";

grant update on table "public"."cockpit_anomaly_alerts" to "service_role";

grant delete on table "public"."cockpit_hourly_snapshots" to "anon";

grant insert on table "public"."cockpit_hourly_snapshots" to "anon";

grant references on table "public"."cockpit_hourly_snapshots" to "anon";

grant select on table "public"."cockpit_hourly_snapshots" to "anon";

grant trigger on table "public"."cockpit_hourly_snapshots" to "anon";

grant truncate on table "public"."cockpit_hourly_snapshots" to "anon";

grant update on table "public"."cockpit_hourly_snapshots" to "anon";

grant delete on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant insert on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant references on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant select on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant trigger on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant truncate on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant update on table "public"."cockpit_hourly_snapshots" to "authenticated";

grant delete on table "public"."cockpit_hourly_snapshots" to "service_role";

grant insert on table "public"."cockpit_hourly_snapshots" to "service_role";

grant references on table "public"."cockpit_hourly_snapshots" to "service_role";

grant select on table "public"."cockpit_hourly_snapshots" to "service_role";

grant trigger on table "public"."cockpit_hourly_snapshots" to "service_role";

grant truncate on table "public"."cockpit_hourly_snapshots" to "service_role";

grant update on table "public"."cockpit_hourly_snapshots" to "service_role";

grant delete on table "public"."cockpit_table_performance" to "anon";

grant insert on table "public"."cockpit_table_performance" to "anon";

grant references on table "public"."cockpit_table_performance" to "anon";

grant select on table "public"."cockpit_table_performance" to "anon";

grant trigger on table "public"."cockpit_table_performance" to "anon";

grant truncate on table "public"."cockpit_table_performance" to "anon";

grant update on table "public"."cockpit_table_performance" to "anon";

grant delete on table "public"."cockpit_table_performance" to "authenticated";

grant insert on table "public"."cockpit_table_performance" to "authenticated";

grant references on table "public"."cockpit_table_performance" to "authenticated";

grant select on table "public"."cockpit_table_performance" to "authenticated";

grant trigger on table "public"."cockpit_table_performance" to "authenticated";

grant truncate on table "public"."cockpit_table_performance" to "authenticated";

grant update on table "public"."cockpit_table_performance" to "authenticated";

grant delete on table "public"."cockpit_table_performance" to "service_role";

grant insert on table "public"."cockpit_table_performance" to "service_role";

grant references on table "public"."cockpit_table_performance" to "service_role";

grant select on table "public"."cockpit_table_performance" to "service_role";

grant trigger on table "public"."cockpit_table_performance" to "service_role";

grant truncate on table "public"."cockpit_table_performance" to "service_role";

grant update on table "public"."cockpit_table_performance" to "service_role";

grant delete on table "public"."day_schedules" to "anon";

grant insert on table "public"."day_schedules" to "anon";

grant references on table "public"."day_schedules" to "anon";

grant select on table "public"."day_schedules" to "anon";

grant trigger on table "public"."day_schedules" to "anon";

grant truncate on table "public"."day_schedules" to "anon";

grant update on table "public"."day_schedules" to "anon";

grant delete on table "public"."day_schedules" to "authenticated";

grant insert on table "public"."day_schedules" to "authenticated";

grant references on table "public"."day_schedules" to "authenticated";

grant select on table "public"."day_schedules" to "authenticated";

grant trigger on table "public"."day_schedules" to "authenticated";

grant truncate on table "public"."day_schedules" to "authenticated";

grant update on table "public"."day_schedules" to "authenticated";

grant delete on table "public"."day_schedules" to "service_role";

grant insert on table "public"."day_schedules" to "service_role";

grant references on table "public"."day_schedules" to "service_role";

grant select on table "public"."day_schedules" to "service_role";

grant trigger on table "public"."day_schedules" to "service_role";

grant truncate on table "public"."day_schedules" to "service_role";

grant update on table "public"."day_schedules" to "service_role";

grant delete on table "public"."director_notifications_log" to "anon";

grant insert on table "public"."director_notifications_log" to "anon";

grant references on table "public"."director_notifications_log" to "anon";

grant select on table "public"."director_notifications_log" to "anon";

grant trigger on table "public"."director_notifications_log" to "anon";

grant truncate on table "public"."director_notifications_log" to "anon";

grant update on table "public"."director_notifications_log" to "anon";

grant delete on table "public"."director_notifications_log" to "authenticated";

grant insert on table "public"."director_notifications_log" to "authenticated";

grant references on table "public"."director_notifications_log" to "authenticated";

grant select on table "public"."director_notifications_log" to "authenticated";

grant trigger on table "public"."director_notifications_log" to "authenticated";

grant truncate on table "public"."director_notifications_log" to "authenticated";

grant update on table "public"."director_notifications_log" to "authenticated";

grant delete on table "public"."director_notifications_log" to "service_role";

grant insert on table "public"."director_notifications_log" to "service_role";

grant references on table "public"."director_notifications_log" to "service_role";

grant select on table "public"."director_notifications_log" to "service_role";

grant trigger on table "public"."director_notifications_log" to "service_role";

grant truncate on table "public"."director_notifications_log" to "service_role";

grant update on table "public"."director_notifications_log" to "service_role";

grant delete on table "public"."menu_items" to "anon";

grant insert on table "public"."menu_items" to "anon";

grant references on table "public"."menu_items" to "anon";

grant select on table "public"."menu_items" to "anon";

grant trigger on table "public"."menu_items" to "anon";

grant truncate on table "public"."menu_items" to "anon";

grant update on table "public"."menu_items" to "anon";

grant delete on table "public"."menu_items" to "authenticated";

grant insert on table "public"."menu_items" to "authenticated";

grant references on table "public"."menu_items" to "authenticated";

grant select on table "public"."menu_items" to "authenticated";

grant trigger on table "public"."menu_items" to "authenticated";

grant truncate on table "public"."menu_items" to "authenticated";

grant update on table "public"."menu_items" to "authenticated";

grant delete on table "public"."menu_items" to "service_role";

grant insert on table "public"."menu_items" to "service_role";

grant references on table "public"."menu_items" to "service_role";

grant select on table "public"."menu_items" to "service_role";

grant trigger on table "public"."menu_items" to "service_role";

grant truncate on table "public"."menu_items" to "service_role";

grant update on table "public"."menu_items" to "service_role";

grant delete on table "public"."ops_departments" to "anon";

grant insert on table "public"."ops_departments" to "anon";

grant references on table "public"."ops_departments" to "anon";

grant select on table "public"."ops_departments" to "anon";

grant trigger on table "public"."ops_departments" to "anon";

grant truncate on table "public"."ops_departments" to "anon";

grant update on table "public"."ops_departments" to "anon";

grant delete on table "public"."ops_departments" to "authenticated";

grant insert on table "public"."ops_departments" to "authenticated";

grant references on table "public"."ops_departments" to "authenticated";

grant select on table "public"."ops_departments" to "authenticated";

grant trigger on table "public"."ops_departments" to "authenticated";

grant truncate on table "public"."ops_departments" to "authenticated";

grant update on table "public"."ops_departments" to "authenticated";

grant delete on table "public"."ops_departments" to "service_role";

grant insert on table "public"."ops_departments" to "service_role";

grant references on table "public"."ops_departments" to "service_role";

grant select on table "public"."ops_departments" to "service_role";

grant trigger on table "public"."ops_departments" to "service_role";

grant truncate on table "public"."ops_departments" to "service_role";

grant update on table "public"."ops_departments" to "service_role";

grant delete on table "public"."ops_role_area_rules" to "anon";

grant insert on table "public"."ops_role_area_rules" to "anon";

grant references on table "public"."ops_role_area_rules" to "anon";

grant select on table "public"."ops_role_area_rules" to "anon";

grant trigger on table "public"."ops_role_area_rules" to "anon";

grant truncate on table "public"."ops_role_area_rules" to "anon";

grant update on table "public"."ops_role_area_rules" to "anon";

grant delete on table "public"."ops_role_area_rules" to "authenticated";

grant insert on table "public"."ops_role_area_rules" to "authenticated";

grant references on table "public"."ops_role_area_rules" to "authenticated";

grant select on table "public"."ops_role_area_rules" to "authenticated";

grant trigger on table "public"."ops_role_area_rules" to "authenticated";

grant truncate on table "public"."ops_role_area_rules" to "authenticated";

grant update on table "public"."ops_role_area_rules" to "authenticated";

grant delete on table "public"."ops_role_area_rules" to "service_role";

grant insert on table "public"."ops_role_area_rules" to "service_role";

grant references on table "public"."ops_role_area_rules" to "service_role";

grant select on table "public"."ops_role_area_rules" to "service_role";

grant trigger on table "public"."ops_role_area_rules" to "service_role";

grant truncate on table "public"."ops_role_area_rules" to "service_role";

grant update on table "public"."ops_role_area_rules" to "service_role";

grant delete on table "public"."ops_roles" to "anon";

grant insert on table "public"."ops_roles" to "anon";

grant references on table "public"."ops_roles" to "anon";

grant select on table "public"."ops_roles" to "anon";

grant trigger on table "public"."ops_roles" to "anon";

grant truncate on table "public"."ops_roles" to "anon";

grant update on table "public"."ops_roles" to "anon";

grant delete on table "public"."ops_roles" to "authenticated";

grant insert on table "public"."ops_roles" to "authenticated";

grant references on table "public"."ops_roles" to "authenticated";

grant select on table "public"."ops_roles" to "authenticated";

grant trigger on table "public"."ops_roles" to "authenticated";

grant truncate on table "public"."ops_roles" to "authenticated";

grant update on table "public"."ops_roles" to "authenticated";

grant delete on table "public"."ops_roles" to "service_role";

grant insert on table "public"."ops_roles" to "service_role";

grant references on table "public"."ops_roles" to "service_role";

grant select on table "public"."ops_roles" to "service_role";

grant trigger on table "public"."ops_roles" to "service_role";

grant truncate on table "public"."ops_roles" to "service_role";

grant update on table "public"."ops_roles" to "service_role";

grant delete on table "public"."ops_service_order_deliveries" to "anon";

grant insert on table "public"."ops_service_order_deliveries" to "anon";

grant references on table "public"."ops_service_order_deliveries" to "anon";

grant select on table "public"."ops_service_order_deliveries" to "anon";

grant trigger on table "public"."ops_service_order_deliveries" to "anon";

grant truncate on table "public"."ops_service_order_deliveries" to "anon";

grant update on table "public"."ops_service_order_deliveries" to "anon";

grant delete on table "public"."ops_service_order_deliveries" to "authenticated";

grant insert on table "public"."ops_service_order_deliveries" to "authenticated";

grant references on table "public"."ops_service_order_deliveries" to "authenticated";

grant select on table "public"."ops_service_order_deliveries" to "authenticated";

grant trigger on table "public"."ops_service_order_deliveries" to "authenticated";

grant truncate on table "public"."ops_service_order_deliveries" to "authenticated";

grant update on table "public"."ops_service_order_deliveries" to "authenticated";

grant delete on table "public"."ops_service_order_deliveries" to "service_role";

grant insert on table "public"."ops_service_order_deliveries" to "service_role";

grant references on table "public"."ops_service_order_deliveries" to "service_role";

grant select on table "public"."ops_service_order_deliveries" to "service_role";

grant trigger on table "public"."ops_service_order_deliveries" to "service_role";

grant truncate on table "public"."ops_service_order_deliveries" to "service_role";

grant update on table "public"."ops_service_order_deliveries" to "service_role";

grant delete on table "public"."ops_service_orders" to "anon";

grant insert on table "public"."ops_service_orders" to "anon";

grant references on table "public"."ops_service_orders" to "anon";

grant select on table "public"."ops_service_orders" to "anon";

grant trigger on table "public"."ops_service_orders" to "anon";

grant truncate on table "public"."ops_service_orders" to "anon";

grant update on table "public"."ops_service_orders" to "anon";

grant delete on table "public"."ops_service_orders" to "authenticated";

grant insert on table "public"."ops_service_orders" to "authenticated";

grant references on table "public"."ops_service_orders" to "authenticated";

grant select on table "public"."ops_service_orders" to "authenticated";

grant trigger on table "public"."ops_service_orders" to "authenticated";

grant truncate on table "public"."ops_service_orders" to "authenticated";

grant update on table "public"."ops_service_orders" to "authenticated";

grant delete on table "public"."ops_service_orders" to "service_role";

grant insert on table "public"."ops_service_orders" to "service_role";

grant references on table "public"."ops_service_orders" to "service_role";

grant select on table "public"."ops_service_orders" to "service_role";

grant trigger on table "public"."ops_service_orders" to "service_role";

grant truncate on table "public"."ops_service_orders" to "service_role";

grant update on table "public"."ops_service_orders" to "service_role";

grant delete on table "public"."playbook_rules" to "anon";

grant insert on table "public"."playbook_rules" to "anon";

grant references on table "public"."playbook_rules" to "anon";

grant select on table "public"."playbook_rules" to "anon";

grant trigger on table "public"."playbook_rules" to "anon";

grant truncate on table "public"."playbook_rules" to "anon";

grant update on table "public"."playbook_rules" to "anon";

grant delete on table "public"."playbook_rules" to "authenticated";

grant insert on table "public"."playbook_rules" to "authenticated";

grant references on table "public"."playbook_rules" to "authenticated";

grant select on table "public"."playbook_rules" to "authenticated";

grant trigger on table "public"."playbook_rules" to "authenticated";

grant truncate on table "public"."playbook_rules" to "authenticated";

grant update on table "public"."playbook_rules" to "authenticated";

grant delete on table "public"."playbook_rules" to "service_role";

grant insert on table "public"."playbook_rules" to "service_role";

grant references on table "public"."playbook_rules" to "service_role";

grant select on table "public"."playbook_rules" to "service_role";

grant trigger on table "public"."playbook_rules" to "service_role";

grant truncate on table "public"."playbook_rules" to "service_role";

grant update on table "public"."playbook_rules" to "service_role";

grant delete on table "public"."pos_table_state" to "anon";

grant insert on table "public"."pos_table_state" to "anon";

grant references on table "public"."pos_table_state" to "anon";

grant select on table "public"."pos_table_state" to "anon";

grant trigger on table "public"."pos_table_state" to "anon";

grant truncate on table "public"."pos_table_state" to "anon";

grant update on table "public"."pos_table_state" to "anon";

grant delete on table "public"."pos_table_state" to "authenticated";

grant insert on table "public"."pos_table_state" to "authenticated";

grant references on table "public"."pos_table_state" to "authenticated";

grant select on table "public"."pos_table_state" to "authenticated";

grant trigger on table "public"."pos_table_state" to "authenticated";

grant truncate on table "public"."pos_table_state" to "authenticated";

grant update on table "public"."pos_table_state" to "authenticated";

grant delete on table "public"."pos_table_state" to "service_role";

grant insert on table "public"."pos_table_state" to "service_role";

grant references on table "public"."pos_table_state" to "service_role";

grant select on table "public"."pos_table_state" to "service_role";

grant trigger on table "public"."pos_table_state" to "service_role";

grant truncate on table "public"."pos_table_state" to "service_role";

grant update on table "public"."pos_table_state" to "service_role";

grant delete on table "public"."restaurant_ai_config" to "anon";

grant insert on table "public"."restaurant_ai_config" to "anon";

grant references on table "public"."restaurant_ai_config" to "anon";

grant select on table "public"."restaurant_ai_config" to "anon";

grant trigger on table "public"."restaurant_ai_config" to "anon";

grant truncate on table "public"."restaurant_ai_config" to "anon";

grant update on table "public"."restaurant_ai_config" to "anon";

grant delete on table "public"."restaurant_ai_config" to "authenticated";

grant insert on table "public"."restaurant_ai_config" to "authenticated";

grant references on table "public"."restaurant_ai_config" to "authenticated";

grant select on table "public"."restaurant_ai_config" to "authenticated";

grant trigger on table "public"."restaurant_ai_config" to "authenticated";

grant truncate on table "public"."restaurant_ai_config" to "authenticated";

grant update on table "public"."restaurant_ai_config" to "authenticated";

grant delete on table "public"."restaurant_ai_config" to "service_role";

grant insert on table "public"."restaurant_ai_config" to "service_role";

grant references on table "public"."restaurant_ai_config" to "service_role";

grant select on table "public"."restaurant_ai_config" to "service_role";

grant trigger on table "public"."restaurant_ai_config" to "service_role";

grant truncate on table "public"."restaurant_ai_config" to "service_role";

grant update on table "public"."restaurant_ai_config" to "service_role";

grant delete on table "public"."restaurant_hours" to "anon";

grant insert on table "public"."restaurant_hours" to "anon";

grant references on table "public"."restaurant_hours" to "anon";

grant select on table "public"."restaurant_hours" to "anon";

grant trigger on table "public"."restaurant_hours" to "anon";

grant truncate on table "public"."restaurant_hours" to "anon";

grant update on table "public"."restaurant_hours" to "anon";

grant delete on table "public"."restaurant_hours" to "authenticated";

grant insert on table "public"."restaurant_hours" to "authenticated";

grant references on table "public"."restaurant_hours" to "authenticated";

grant select on table "public"."restaurant_hours" to "authenticated";

grant trigger on table "public"."restaurant_hours" to "authenticated";

grant truncate on table "public"."restaurant_hours" to "authenticated";

grant update on table "public"."restaurant_hours" to "authenticated";

grant delete on table "public"."restaurant_hours" to "service_role";

grant insert on table "public"."restaurant_hours" to "service_role";

grant references on table "public"."restaurant_hours" to "service_role";

grant select on table "public"."restaurant_hours" to "service_role";

grant trigger on table "public"."restaurant_hours" to "service_role";

grant truncate on table "public"."restaurant_hours" to "service_role";

grant update on table "public"."restaurant_hours" to "service_role";

grant delete on table "public"."retraining_jobs" to "anon";

grant insert on table "public"."retraining_jobs" to "anon";

grant references on table "public"."retraining_jobs" to "anon";

grant select on table "public"."retraining_jobs" to "anon";

grant trigger on table "public"."retraining_jobs" to "anon";

grant truncate on table "public"."retraining_jobs" to "anon";

grant update on table "public"."retraining_jobs" to "anon";

grant delete on table "public"."retraining_jobs" to "authenticated";

grant insert on table "public"."retraining_jobs" to "authenticated";

grant references on table "public"."retraining_jobs" to "authenticated";

grant select on table "public"."retraining_jobs" to "authenticated";

grant trigger on table "public"."retraining_jobs" to "authenticated";

grant truncate on table "public"."retraining_jobs" to "authenticated";

grant update on table "public"."retraining_jobs" to "authenticated";

grant delete on table "public"."retraining_jobs" to "service_role";

grant insert on table "public"."retraining_jobs" to "service_role";

grant references on table "public"."retraining_jobs" to "service_role";

grant select on table "public"."retraining_jobs" to "service_role";

grant trigger on table "public"."retraining_jobs" to "service_role";

grant truncate on table "public"."retraining_jobs" to "service_role";

grant update on table "public"."retraining_jobs" to "service_role";

grant delete on table "public"."service_shift_assignments" to "anon";

grant insert on table "public"."service_shift_assignments" to "anon";

grant references on table "public"."service_shift_assignments" to "anon";

grant select on table "public"."service_shift_assignments" to "anon";

grant trigger on table "public"."service_shift_assignments" to "anon";

grant truncate on table "public"."service_shift_assignments" to "anon";

grant update on table "public"."service_shift_assignments" to "anon";

grant delete on table "public"."service_shift_assignments" to "authenticated";

grant insert on table "public"."service_shift_assignments" to "authenticated";

grant references on table "public"."service_shift_assignments" to "authenticated";

grant select on table "public"."service_shift_assignments" to "authenticated";

grant trigger on table "public"."service_shift_assignments" to "authenticated";

grant truncate on table "public"."service_shift_assignments" to "authenticated";

grant update on table "public"."service_shift_assignments" to "authenticated";

grant delete on table "public"."service_shift_assignments" to "service_role";

grant insert on table "public"."service_shift_assignments" to "service_role";

grant references on table "public"."service_shift_assignments" to "service_role";

grant select on table "public"."service_shift_assignments" to "service_role";

grant trigger on table "public"."service_shift_assignments" to "service_role";

grant truncate on table "public"."service_shift_assignments" to "service_role";

grant update on table "public"."service_shift_assignments" to "service_role";

grant delete on table "public"."service_shift_checkins" to "anon";

grant insert on table "public"."service_shift_checkins" to "anon";

grant references on table "public"."service_shift_checkins" to "anon";

grant select on table "public"."service_shift_checkins" to "anon";

grant trigger on table "public"."service_shift_checkins" to "anon";

grant truncate on table "public"."service_shift_checkins" to "anon";

grant update on table "public"."service_shift_checkins" to "anon";

grant delete on table "public"."service_shift_checkins" to "authenticated";

grant insert on table "public"."service_shift_checkins" to "authenticated";

grant references on table "public"."service_shift_checkins" to "authenticated";

grant select on table "public"."service_shift_checkins" to "authenticated";

grant trigger on table "public"."service_shift_checkins" to "authenticated";

grant truncate on table "public"."service_shift_checkins" to "authenticated";

grant update on table "public"."service_shift_checkins" to "authenticated";

grant delete on table "public"."service_shift_checkins" to "service_role";

grant insert on table "public"."service_shift_checkins" to "service_role";

grant references on table "public"."service_shift_checkins" to "service_role";

grant select on table "public"."service_shift_checkins" to "service_role";

grant trigger on table "public"."service_shift_checkins" to "service_role";

grant truncate on table "public"."service_shift_checkins" to "service_role";

grant update on table "public"."service_shift_checkins" to "service_role";

grant delete on table "public"."shift_briefings" to "anon";

grant insert on table "public"."shift_briefings" to "anon";

grant references on table "public"."shift_briefings" to "anon";

grant select on table "public"."shift_briefings" to "anon";

grant trigger on table "public"."shift_briefings" to "anon";

grant truncate on table "public"."shift_briefings" to "anon";

grant update on table "public"."shift_briefings" to "anon";

grant delete on table "public"."shift_briefings" to "authenticated";

grant insert on table "public"."shift_briefings" to "authenticated";

grant references on table "public"."shift_briefings" to "authenticated";

grant select on table "public"."shift_briefings" to "authenticated";

grant trigger on table "public"."shift_briefings" to "authenticated";

grant truncate on table "public"."shift_briefings" to "authenticated";

grant update on table "public"."shift_briefings" to "authenticated";

grant delete on table "public"."shift_briefings" to "service_role";

grant insert on table "public"."shift_briefings" to "service_role";

grant references on table "public"."shift_briefings" to "service_role";

grant select on table "public"."shift_briefings" to "service_role";

grant trigger on table "public"."shift_briefings" to "service_role";

grant truncate on table "public"."shift_briefings" to "service_role";

grant update on table "public"."shift_briefings" to "service_role";

grant delete on table "public"."shift_debriefs" to "anon";

grant insert on table "public"."shift_debriefs" to "anon";

grant references on table "public"."shift_debriefs" to "anon";

grant select on table "public"."shift_debriefs" to "anon";

grant trigger on table "public"."shift_debriefs" to "anon";

grant truncate on table "public"."shift_debriefs" to "anon";

grant update on table "public"."shift_debriefs" to "anon";

grant delete on table "public"."shift_debriefs" to "authenticated";

grant insert on table "public"."shift_debriefs" to "authenticated";

grant references on table "public"."shift_debriefs" to "authenticated";

grant select on table "public"."shift_debriefs" to "authenticated";

grant trigger on table "public"."shift_debriefs" to "authenticated";

grant truncate on table "public"."shift_debriefs" to "authenticated";

grant update on table "public"."shift_debriefs" to "authenticated";

grant delete on table "public"."shift_debriefs" to "service_role";

grant insert on table "public"."shift_debriefs" to "service_role";

grant references on table "public"."shift_debriefs" to "service_role";

grant select on table "public"."shift_debriefs" to "service_role";

grant trigger on table "public"."shift_debriefs" to "service_role";

grant truncate on table "public"."shift_debriefs" to "service_role";

grant update on table "public"."shift_debriefs" to "service_role";

grant delete on table "public"."staff_absences" to "anon";

grant insert on table "public"."staff_absences" to "anon";

grant references on table "public"."staff_absences" to "anon";

grant select on table "public"."staff_absences" to "anon";

grant trigger on table "public"."staff_absences" to "anon";

grant truncate on table "public"."staff_absences" to "anon";

grant update on table "public"."staff_absences" to "anon";

grant delete on table "public"."staff_absences" to "authenticated";

grant insert on table "public"."staff_absences" to "authenticated";

grant references on table "public"."staff_absences" to "authenticated";

grant select on table "public"."staff_absences" to "authenticated";

grant trigger on table "public"."staff_absences" to "authenticated";

grant truncate on table "public"."staff_absences" to "authenticated";

grant update on table "public"."staff_absences" to "authenticated";

grant delete on table "public"."staff_absences" to "service_role";

grant insert on table "public"."staff_absences" to "service_role";

grant references on table "public"."staff_absences" to "service_role";

grant select on table "public"."staff_absences" to "service_role";

grant trigger on table "public"."staff_absences" to "service_role";

grant truncate on table "public"."staff_absences" to "service_role";

grant update on table "public"."staff_absences" to "service_role";

grant delete on table "public"."staff_allocation" to "anon";

grant insert on table "public"."staff_allocation" to "anon";

grant references on table "public"."staff_allocation" to "anon";

grant select on table "public"."staff_allocation" to "anon";

grant trigger on table "public"."staff_allocation" to "anon";

grant truncate on table "public"."staff_allocation" to "anon";

grant update on table "public"."staff_allocation" to "anon";

grant delete on table "public"."staff_allocation" to "authenticated";

grant insert on table "public"."staff_allocation" to "authenticated";

grant references on table "public"."staff_allocation" to "authenticated";

grant select on table "public"."staff_allocation" to "authenticated";

grant trigger on table "public"."staff_allocation" to "authenticated";

grant truncate on table "public"."staff_allocation" to "authenticated";

grant update on table "public"."staff_allocation" to "authenticated";

grant delete on table "public"."staff_allocation" to "service_role";

grant insert on table "public"."staff_allocation" to "service_role";

grant references on table "public"."staff_allocation" to "service_role";

grant select on table "public"."staff_allocation" to "service_role";

grant trigger on table "public"."staff_allocation" to "service_role";

grant truncate on table "public"."staff_allocation" to "service_role";

grant update on table "public"."staff_allocation" to "service_role";

grant delete on table "public"."staff_people" to "anon";

grant insert on table "public"."staff_people" to "anon";

grant references on table "public"."staff_people" to "anon";

grant select on table "public"."staff_people" to "anon";

grant trigger on table "public"."staff_people" to "anon";

grant truncate on table "public"."staff_people" to "anon";

grant update on table "public"."staff_people" to "anon";

grant delete on table "public"."staff_people" to "authenticated";

grant insert on table "public"."staff_people" to "authenticated";

grant references on table "public"."staff_people" to "authenticated";

grant select on table "public"."staff_people" to "authenticated";

grant trigger on table "public"."staff_people" to "authenticated";

grant truncate on table "public"."staff_people" to "authenticated";

grant update on table "public"."staff_people" to "authenticated";

grant delete on table "public"."staff_people" to "service_role";

grant insert on table "public"."staff_people" to "service_role";

grant references on table "public"."staff_people" to "service_role";

grant select on table "public"."staff_people" to "service_role";

grant trigger on table "public"."staff_people" to "service_role";

grant truncate on table "public"."staff_people" to "service_role";

grant update on table "public"."staff_people" to "service_role";

grant delete on table "public"."table_events_orphans" to "anon";

grant insert on table "public"."table_events_orphans" to "anon";

grant references on table "public"."table_events_orphans" to "anon";

grant select on table "public"."table_events_orphans" to "anon";

grant trigger on table "public"."table_events_orphans" to "anon";

grant truncate on table "public"."table_events_orphans" to "anon";

grant update on table "public"."table_events_orphans" to "anon";

grant delete on table "public"."table_events_orphans" to "authenticated";

grant insert on table "public"."table_events_orphans" to "authenticated";

grant references on table "public"."table_events_orphans" to "authenticated";

grant select on table "public"."table_events_orphans" to "authenticated";

grant trigger on table "public"."table_events_orphans" to "authenticated";

grant truncate on table "public"."table_events_orphans" to "authenticated";

grant update on table "public"."table_events_orphans" to "authenticated";

grant delete on table "public"."table_events_orphans" to "service_role";

grant insert on table "public"."table_events_orphans" to "service_role";

grant references on table "public"."table_events_orphans" to "service_role";

grant select on table "public"."table_events_orphans" to "service_role";

grant trigger on table "public"."table_events_orphans" to "service_role";

grant truncate on table "public"."table_events_orphans" to "service_role";

grant update on table "public"."table_events_orphans" to "service_role";

grant delete on table "public"."table_performance" to "anon";

grant insert on table "public"."table_performance" to "anon";

grant references on table "public"."table_performance" to "anon";

grant select on table "public"."table_performance" to "anon";

grant trigger on table "public"."table_performance" to "anon";

grant truncate on table "public"."table_performance" to "anon";

grant update on table "public"."table_performance" to "anon";

grant delete on table "public"."table_performance" to "authenticated";

grant insert on table "public"."table_performance" to "authenticated";

grant references on table "public"."table_performance" to "authenticated";

grant select on table "public"."table_performance" to "authenticated";

grant trigger on table "public"."table_performance" to "authenticated";

grant truncate on table "public"."table_performance" to "authenticated";

grant update on table "public"."table_performance" to "authenticated";

grant delete on table "public"."table_performance" to "service_role";

grant insert on table "public"."table_performance" to "service_role";

grant references on table "public"."table_performance" to "service_role";

grant select on table "public"."table_performance" to "service_role";

grant trigger on table "public"."table_performance" to "service_role";

grant truncate on table "public"."table_performance" to "service_role";

grant update on table "public"."table_performance" to "service_role";

grant delete on table "public"."table_positions" to "anon";

grant insert on table "public"."table_positions" to "anon";

grant references on table "public"."table_positions" to "anon";

grant select on table "public"."table_positions" to "anon";

grant trigger on table "public"."table_positions" to "anon";

grant truncate on table "public"."table_positions" to "anon";

grant update on table "public"."table_positions" to "anon";

grant delete on table "public"."table_positions" to "authenticated";

grant insert on table "public"."table_positions" to "authenticated";

grant references on table "public"."table_positions" to "authenticated";

grant select on table "public"."table_positions" to "authenticated";

grant trigger on table "public"."table_positions" to "authenticated";

grant truncate on table "public"."table_positions" to "authenticated";

grant update on table "public"."table_positions" to "authenticated";

grant delete on table "public"."table_positions" to "service_role";

grant insert on table "public"."table_positions" to "service_role";

grant references on table "public"."table_positions" to "service_role";

grant select on table "public"."table_positions" to "service_role";

grant trigger on table "public"."table_positions" to "service_role";

grant truncate on table "public"."table_positions" to "service_role";

grant update on table "public"."table_positions" to "service_role";

grant delete on table "public"."telegram_logs" to "anon";

grant insert on table "public"."telegram_logs" to "anon";

grant references on table "public"."telegram_logs" to "anon";

grant select on table "public"."telegram_logs" to "anon";

grant trigger on table "public"."telegram_logs" to "anon";

grant truncate on table "public"."telegram_logs" to "anon";

grant update on table "public"."telegram_logs" to "anon";

grant delete on table "public"."telegram_logs" to "authenticated";

grant insert on table "public"."telegram_logs" to "authenticated";

grant references on table "public"."telegram_logs" to "authenticated";

grant select on table "public"."telegram_logs" to "authenticated";

grant trigger on table "public"."telegram_logs" to "authenticated";

grant truncate on table "public"."telegram_logs" to "authenticated";

grant update on table "public"."telegram_logs" to "authenticated";

grant delete on table "public"."telegram_logs" to "service_role";

grant insert on table "public"."telegram_logs" to "service_role";

grant references on table "public"."telegram_logs" to "service_role";

grant select on table "public"."telegram_logs" to "service_role";

grant trigger on table "public"."telegram_logs" to "service_role";

grant truncate on table "public"."telegram_logs" to "service_role";

grant update on table "public"."telegram_logs" to "service_role";

grant delete on table "public"."telegram_users" to "anon";

grant insert on table "public"."telegram_users" to "anon";

grant references on table "public"."telegram_users" to "anon";

grant select on table "public"."telegram_users" to "anon";

grant trigger on table "public"."telegram_users" to "anon";

grant truncate on table "public"."telegram_users" to "anon";

grant update on table "public"."telegram_users" to "anon";

grant delete on table "public"."telegram_users" to "authenticated";

grant insert on table "public"."telegram_users" to "authenticated";

grant references on table "public"."telegram_users" to "authenticated";

grant select on table "public"."telegram_users" to "authenticated";

grant trigger on table "public"."telegram_users" to "authenticated";

grant truncate on table "public"."telegram_users" to "authenticated";

grant update on table "public"."telegram_users" to "authenticated";

grant delete on table "public"."telegram_users" to "service_role";

grant insert on table "public"."telegram_users" to "service_role";

grant references on table "public"."telegram_users" to "service_role";

grant select on table "public"."telegram_users" to "service_role";

grant trigger on table "public"."telegram_users" to "service_role";

grant truncate on table "public"."telegram_users" to "service_role";

grant update on table "public"."telegram_users" to "service_role";

grant delete on table "public"."weather_integration" to "anon";

grant insert on table "public"."weather_integration" to "anon";

grant references on table "public"."weather_integration" to "anon";

grant select on table "public"."weather_integration" to "anon";

grant trigger on table "public"."weather_integration" to "anon";

grant truncate on table "public"."weather_integration" to "anon";

grant update on table "public"."weather_integration" to "anon";

grant delete on table "public"."weather_integration" to "authenticated";

grant insert on table "public"."weather_integration" to "authenticated";

grant references on table "public"."weather_integration" to "authenticated";

grant select on table "public"."weather_integration" to "authenticated";

grant trigger on table "public"."weather_integration" to "authenticated";

grant truncate on table "public"."weather_integration" to "authenticated";

grant update on table "public"."weather_integration" to "authenticated";

grant delete on table "public"."weather_integration" to "service_role";

grant insert on table "public"."weather_integration" to "service_role";

grant references on table "public"."weather_integration" to "service_role";

grant select on table "public"."weather_integration" to "service_role";

grant trigger on table "public"."weather_integration" to "service_role";

grant truncate on table "public"."weather_integration" to "service_role";

grant update on table "public"."weather_integration" to "service_role";


  create policy "ai_docs_by_restaurant"
  on "public"."ai_docs"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "ai_embeddings_by_restaurant"
  on "public"."ai_embeddings"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "analytics_by_restaurant"
  on "public"."analytics_daily_summary"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "analytics_pred_own_restaurant"
  on "public"."analytics_predictions"
  as permissive
  for all
  to public
using (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.user_id = auth.uid()) AND (rm.restaurant_id = analytics_predictions.restaurant_id))))));



  create policy "cockpit_anomaly_own_restaurant"
  on "public"."cockpit_anomaly_alerts"
  as permissive
  for all
  to public
using (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.user_id = auth.uid()) AND (rm.restaurant_id = cockpit_anomaly_alerts.restaurant_id))))));



  create policy "cockpit_snap_insert_on_own_restaurant"
  on "public"."cockpit_hourly_snapshots"
  as permissive
  for insert
  to public
with check (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.user_id = auth.uid()) AND (rm.restaurant_id = cockpit_hourly_snapshots.restaurant_id))))));



  create policy "cockpit_snap_select_own_restaurant"
  on "public"."cockpit_hourly_snapshots"
  as permissive
  for select
  to public
using (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.user_id = auth.uid()) AND (rm.restaurant_id = cockpit_hourly_snapshots.restaurant_id))))));



  create policy "cockpit_perf_own_restaurant"
  on "public"."cockpit_table_performance"
  as permissive
  for all
  to public
using (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.user_id = auth.uid()) AND (rm.restaurant_id = cockpit_table_performance.restaurant_id))))));



  create policy "customers_modify_own_tenant"
  on "public"."customers"
  as permissive
  for all
  to authenticated
using ((restaurant_id = ((auth.jwt() ->> 'restaurant_id'::text))::uuid))
with check ((restaurant_id = ((auth.jwt() ->> 'restaurant_id'::text))::uuid));



  create policy "customers_select_own_tenant"
  on "public"."customers"
  as permissive
  for select
  to authenticated
using ((restaurant_id = ((auth.jwt() ->> 'restaurant_id'::text))::uuid));



  create policy "Allow all"
  on "public"."day_schedules"
  as permissive
  for all
  to public
using (true)
with check (true);



  create policy "director_notif_insert_on_own_restaurant"
  on "public"."director_notifications_log"
  as permissive
  for insert
  to public
with check (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members ru
  WHERE ((ru.user_id = auth.uid()) AND (ru.restaurant_id = director_notifications_log.restaurant_id))))));



  create policy "director_notif_select_own_restaurant"
  on "public"."director_notifications_log"
  as permissive
  for select
  to public
using (((auth.uid() IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members ru
  WHERE ((ru.user_id = auth.uid()) AND (ru.restaurant_id = director_notifications_log.restaurant_id))))));



  create policy "allow_system_logs"
  on "public"."interaction_logs"
  as permissive
  for insert
  to public
with check (true);



  create policy "interaction_logs_by_restaurant"
  on "public"."interaction_logs"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "interaction_logs_insert_with_restaurant"
  on "public"."interaction_logs"
  as permissive
  for insert
  to public
with check (((restaurant_id IS NULL) OR (restaurant_id = public.current_restaurant_id())));



  create policy "messages_delete_admin"
  on "public"."messages_whatsapp"
  as permissive
  for delete
  to authenticated
using (public.is_restaurant_admin(restaurant_id, auth.uid()));



  create policy "messages_insert_member"
  on "public"."messages_whatsapp"
  as permissive
  for insert
  to authenticated
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "messages_select_member"
  on "public"."messages_whatsapp"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "messages_update_admin"
  on "public"."messages_whatsapp"
  as permissive
  for update
  to authenticated
using (public.is_restaurant_admin(restaurant_id, auth.uid()))
with check (public.is_restaurant_admin(restaurant_id, auth.uid()));



  create policy "messages_whatsapp_member_rw"
  on "public"."messages_whatsapp"
  as permissive
  for all
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = messages_whatsapp.restaurant_id) AND ((rm.auth_user_id = auth.uid()) OR (rm.user_id = auth.uid()))))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = messages_whatsapp.restaurant_id) AND ((rm.auth_user_id = auth.uid()) OR (rm.user_id = auth.uid()))))));



  create policy "whatsapp_insert_member"
  on "public"."messages_whatsapp"
  as permissive
  for insert
  to authenticated
with check (public.is_restaurant_member_v2(restaurant_id));



  create policy "whatsapp_select_member"
  on "public"."messages_whatsapp"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member_v2(restaurant_id));



  create policy "Service can insert notification logs"
  on "public"."notification_logs"
  as permissive
  for insert
  to authenticated
with check (true);



  create policy "Users can view notification logs for their restaurants"
  on "public"."notification_logs"
  as permissive
  for select
  to authenticated
using ((restaurant_id IN ( SELECT restaurant_members.restaurant_id
   FROM public.restaurant_members
  WHERE (restaurant_members.auth_user_id = auth.uid()))));



  create policy "ops_departments_select"
  on "public"."ops_departments"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_departments_write"
  on "public"."ops_departments"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_items_select_members"
  on "public"."ops_memory_items"
  as permissive
  for select
  to public
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = ops_memory_items.restaurant_id) AND (rm.auth_user_id = auth.uid())))));



  create policy "ops_role_area_rules_select"
  on "public"."ops_role_area_rules"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_role_area_rules_write"
  on "public"."ops_role_area_rules"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_roles_select"
  on "public"."ops_roles"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_roles_write"
  on "public"."ops_roles"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_service_order_deliveries_select"
  on "public"."ops_service_order_deliveries"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_service_order_deliveries_write"
  on "public"."ops_service_order_deliveries"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_service_orders_select"
  on "public"."ops_service_orders"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_service_orders_write"
  on "public"."ops_service_orders"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "playbook_rules_select"
  on "public"."playbook_rules"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "playbook_rules_write"
  on "public"."playbook_rules"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "pos_table_state_select_authenticated"
  on "public"."pos_table_state"
  as permissive
  for select
  to authenticated
using (true);



  create policy "reservations_by_restaurant"
  on "public"."reservations"
  as permissive
  for all
  to public
using ((restaurant_id = (((current_setting('request.jwt.claims'::text, true))::json ->> 'restaurant_id'::text))::uuid));



  create policy "reservations_delete_members"
  on "public"."reservations"
  as permissive
  for delete
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = reservations.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "reservations_insert_members"
  on "public"."reservations"
  as permissive
  for insert
  to authenticated
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = reservations.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "reservations_select_members"
  on "public"."reservations"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = reservations.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "reservations_update_members"
  on "public"."reservations"
  as permissive
  for update
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = reservations.restaurant_id) AND (m.auth_user_id = auth.uid())))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = reservations.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "ai_config_insert"
  on "public"."restaurant_ai_config"
  as permissive
  for insert
  to public
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ai_config_select"
  on "public"."restaurant_ai_config"
  as permissive
  for select
  to public
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ai_config_update"
  on "public"."restaurant_ai_config"
  as permissive
  for update
  to public
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "areas_select_member"
  on "public"."restaurant_areas"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "areas_select_members"
  on "public"."restaurant_areas"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = restaurant_areas.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "areas_write_admin"
  on "public"."restaurant_areas"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_admin(restaurant_id, auth.uid()))
with check (public.is_restaurant_admin(restaurant_id, auth.uid()));



  create policy "restaurant_areas_by_restaurant"
  on "public"."restaurant_areas"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "invites_mutate_admin_roles"
  on "public"."restaurant_member_invites"
  as permissive
  for all
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = restaurant_member_invites.restaurant_id) AND (rm.auth_user_id = auth.uid()) AND (lower(COALESCE(rm.role, ''::text)) = ANY (ARRAY['owner'::text, 'director'::text, 'manager'::text, 'admin'::text]))))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = restaurant_member_invites.restaurant_id) AND (rm.auth_user_id = auth.uid()) AND (lower(COALESCE(rm.role, ''::text)) = ANY (ARRAY['owner'::text, 'director'::text, 'manager'::text, 'admin'::text]))))));



  create policy "invites_select_same_restaurant"
  on "public"."restaurant_member_invites"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = restaurant_member_invites.restaurant_id) AND (rm.auth_user_id = auth.uid())))));



  create policy "admins can manage memberships"
  on "public"."restaurant_members"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_admin(restaurant_id))
with check (public.is_restaurant_admin(restaurant_id));



  create policy "users can read own memberships"
  on "public"."restaurant_members"
  as permissive
  for select
  to authenticated
using ((auth_user_id = auth.uid()));



  create policy "admins update settings"
  on "public"."restaurant_settings"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = restaurant_settings.restaurant_id) AND (m.user_id = auth.uid()) AND (m.role = ANY (ARRAY['owner'::text, 'admin'::text]))))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = restaurant_settings.restaurant_id) AND (m.user_id = auth.uid()) AND (m.role = ANY (ARRAY['owner'::text, 'admin'::text]))))));



  create policy "members read settings"
  on "public"."restaurant_settings"
  as permissive
  for select
  to public
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = restaurant_settings.restaurant_id) AND (m.user_id = auth.uid())))));



  create policy "settings_select_member"
  on "public"."restaurant_settings"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "settings_write_admin"
  on "public"."restaurant_settings"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_admin(restaurant_id, auth.uid()))
with check (public.is_restaurant_admin(restaurant_id, auth.uid()));



  create policy "admins can update restaurants"
  on "public"."restaurants"
  as permissive
  for update
  to authenticated
using (public.is_restaurant_admin(id))
with check (public.is_restaurant_admin(id));



  create policy "authenticated can insert restaurants"
  on "public"."restaurants"
  as permissive
  for insert
  to authenticated
with check (true);



  create policy "members can read own restaurants"
  on "public"."restaurants"
  as permissive
  for select
  to public
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = restaurants.id) AND (m.auth_user_id = auth.uid())))));



  create policy "members can read restaurants"
  on "public"."restaurants"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.restaurant_id = restaurants.id) AND (rm.auth_user_id = auth.uid())))));



  create policy "public can read enabled restaurants"
  on "public"."restaurants"
  as permissive
  for select
  to public
using ((public_enabled = true));



  create policy "shift_assignments_select"
  on "public"."service_shift_assignments"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "shift_assignments_write"
  on "public"."service_shift_assignments"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "shift_checkins_select"
  on "public"."service_shift_checkins"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "shift_checkins_write"
  on "public"."service_shift_checkins"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "service_shifts_select"
  on "public"."service_shifts"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "service_shifts_write"
  on "public"."service_shifts"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "members can insert shift_briefings"
  on "public"."shift_briefings"
  as permissive
  for insert
  to authenticated
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_briefings.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "members can read shift_briefings"
  on "public"."shift_briefings"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_briefings.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "members can update shift_briefings"
  on "public"."shift_briefings"
  as permissive
  for update
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_briefings.restaurant_id) AND (m.auth_user_id = auth.uid())))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_briefings.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "shift_briefings_select"
  on "public"."shift_briefings"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "shift_briefings_write"
  on "public"."shift_briefings"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "members can insert shift_debriefs"
  on "public"."shift_debriefs"
  as permissive
  for insert
  to authenticated
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_debriefs.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "members can read shift_debriefs"
  on "public"."shift_debriefs"
  as permissive
  for select
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_debriefs.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "members can update shift_debriefs"
  on "public"."shift_debriefs"
  as permissive
  for update
  to authenticated
using ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_debriefs.restaurant_id) AND (m.auth_user_id = auth.uid())))))
with check ((EXISTS ( SELECT 1
   FROM public.restaurant_members m
  WHERE ((m.restaurant_id = shift_debriefs.restaurant_id) AND (m.auth_user_id = auth.uid())))));



  create policy "shift_debriefs_select"
  on "public"."shift_debriefs"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "shift_debriefs_write"
  on "public"."shift_debriefs"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_absences_select"
  on "public"."staff_absences"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_absences_write"
  on "public"."staff_absences"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_people_select"
  on "public"."staff_people"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_people_write"
  on "public"."staff_people"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "allow all"
  on "public"."table_layouts"
  as permissive
  for all
  to public
using (true);



  create policy "table_occupancy_by_restaurant"
  on "public"."table_occupancy"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "Enable insert access for authenticated users"
  on "public"."table_positions"
  as permissive
  for insert
  to public
with check (true);



  create policy "Enable read access for all users"
  on "public"."table_positions"
  as permissive
  for select
  to public
using (true);



  create policy "Enable update access for authenticated users"
  on "public"."table_positions"
  as permissive
  for update
  to public
using (true)
with check (true);



  create policy "Service role manages telegram logs"
  on "public"."telegram_logs"
  as permissive
  for all
  to public
using ((auth.role() = 'service_role'::text));



  create policy "Service role manages telegram users"
  on "public"."telegram_users"
  as permissive
  for all
  to public
using ((auth.role() = 'service_role'::text));



  create policy "time_slots_by_restaurant"
  on "public"."time_slots"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "users can manage own settings"
  on "public"."user_settings"
  as permissive
  for all
  to public
using ((auth_user_id = auth.uid()))
with check ((auth_user_id = auth.uid()));



  create policy "waiting_list_by_restaurant"
  on "public"."waiting_list"
  as permissive
  for all
  to public
using ((restaurant_id = public.current_restaurant_id()));



  create policy "customers_select_tenant"
  on "public"."customers"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "email_campaign_recipients_select_tenant"
  on "public"."email_campaign_recipients"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "email_campaigns_select_tenant"
  on "public"."email_campaigns"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "event_types_member_all"
  on "public"."event_types"
  as permissive
  for all
  to public
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_audio_jobs_select"
  on "public"."ops_audio_jobs"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_audio_jobs_write"
  on "public"."ops_audio_jobs"
  as permissive
  for all
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_director_notifications_read"
  on "public"."ops_director_notifications"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_items_insert"
  on "public"."ops_memory_items"
  as permissive
  for insert
  to authenticated
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_items_select"
  on "public"."ops_memory_items"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_items_update"
  on "public"."ops_memory_items"
  as permissive
  for update
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_jobs_insert"
  on "public"."ops_memory_jobs"
  as permissive
  for insert
  to authenticated
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_jobs_select"
  on "public"."ops_memory_jobs"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_jobs_update"
  on "public"."ops_memory_jobs"
  as permissive
  for update
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_rollups_select"
  on "public"."ops_memory_rollups"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "ops_memory_rollups_write"
  on "public"."ops_memory_rollups"
  as permissive
  for insert
  to authenticated
with check (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "reservations_select_tenant"
  on "public"."reservations"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "rm_select_tenant"
  on "public"."restaurant_members"
  as permissive
  for select
  to authenticated
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_day_presets_select"
  on "public"."staff_day_presets"
  as permissive
  for select
  to public
using (public.is_restaurant_member(restaurant_id, auth.uid()));



  create policy "staff_day_presets_write"
  on "public"."staff_day_presets"
  as permissive
  for all
  to public
using (public.is_restaurant_member(restaurant_id, auth.uid()))
with check (public.is_restaurant_member(restaurant_id, auth.uid()));


CREATE TRIGGER ops_departments_sync_area AFTER INSERT OR UPDATE OF name, is_active ON public.ops_departments FOR EACH ROW EXECUTE FUNCTION public.trg_sync_department_area();

CREATE TRIGGER trg_ops_departments_updated_at BEFORE UPDATE ON public.ops_departments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_ops_director_state_touch BEFORE UPDATE ON public.ops_director_state FOR EACH ROW EXECUTE FUNCTION public.ops_director_state_touch_updated_at();

CREATE TRIGGER trg_ops_role_area_rules_updated_at BEFORE UPDATE ON public.ops_role_area_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_ops_roles_updated_at BEFORE UPDATE ON public.ops_roles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_ops_service_orders_updated_at BEFORE UPDATE ON public.ops_service_orders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_playbook_rules_updated_at BEFORE UPDATE ON public.playbook_rules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_pos_table_state_updated_at BEFORE UPDATE ON public.pos_table_state FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_reservations_set_updated_at BEFORE UPDATE ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_sync_restaurant_members_user_ids BEFORE INSERT OR UPDATE ON public.restaurant_members FOR EACH ROW EXECUTE FUNCTION public.sync_restaurant_members_user_ids();

CREATE TRIGGER trg_create_default_restaurant_settings AFTER INSERT ON public.restaurants FOR EACH ROW EXECUTE FUNCTION public.create_default_restaurant_settings();

CREATE TRIGGER trg_shift_assignments_updated_at BEFORE UPDATE ON public.service_shift_assignments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_service_shifts_updated_at BEFORE UPDATE ON public.service_shifts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_staff_absences_updated_at BEFORE UPDATE ON public.staff_absences FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_staff_people_updated_at BEFORE UPDATE ON public.staff_people FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TRIGGER trg_set_table_events_restaurant_id BEFORE INSERT ON public.table_events FOR EACH ROW EXECUTE FUNCTION public.set_table_events_restaurant_id();

CREATE TRIGGER trg_sync_reservation_from_occupancy AFTER INSERT OR UPDATE ON public.table_occupancy FOR EACH ROW EXECUTE FUNCTION public.sync_reservation_from_occupancy();

drop policy "ops-audio read" on "storage"."objects";

drop policy "ops-audio write" on "storage"."objects";

drop policy "ops_audio_read" on "storage"."objects";

drop policy "ops_audio_write" on "storage"."objects";


  create policy "Auth delete restaurant-assets 9cyivn_0"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'restaurant-assets'::text) AND (auth.role() = 'authenticated'::text) AND (name ~~ 'restaurants/%'::text)));



  create policy "Auth update restaurant-assets 9cyivn_0"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'restaurant-assets'::text) AND (auth.role() = 'authenticated'::text) AND (name ~~ 'restaurants/%'::text)));



  create policy "Auth upload restaurant-assets 9cyivn_0"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'restaurant-assets'::text) AND (auth.role() = 'authenticated'::text) AND (name ~~ 'restaurants/%'::text)));



  create policy "Public read restaurant-assets 9cyivn_0"
  on "storage"."objects"
  as permissive
  for select
  to public
using (((bucket_id = 'restaurant-assets'::text) AND (name ~~ 'restaurants/%'::text)));



  create policy "allow-public-read 9dqbol_0"
  on "storage"."objects"
  as permissive
  for select
  to anon
using ((bucket_id = 'qrcodes'::text));



  create policy "allow-public-upload 9dqbol_0"
  on "storage"."objects"
  as permissive
  for insert
  to anon
with check ((bucket_id = 'qrcodes'::text));



  create policy "ops_objects_delete"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'ops'::text) AND (metadata ? 'restaurant_id'::text) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.auth_user_id = auth.uid()) AND (rm.restaurant_id = ((objects.metadata ->> 'restaurant_id'::text))::uuid))))));



  create policy "ops_objects_insert"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'ops'::text) AND (metadata ? 'restaurant_id'::text) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.auth_user_id = auth.uid()) AND (rm.restaurant_id = ((objects.metadata ->> 'restaurant_id'::text))::uuid))))));



  create policy "ops_objects_select"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using (((bucket_id = 'ops'::text) AND (metadata ? 'restaurant_id'::text) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.auth_user_id = auth.uid()) AND (rm.restaurant_id = ((objects.metadata ->> 'restaurant_id'::text))::uuid))))));



  create policy "ops_objects_update"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'ops'::text) AND (metadata ? 'restaurant_id'::text) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.auth_user_id = auth.uid()) AND (rm.restaurant_id = ((objects.metadata ->> 'restaurant_id'::text))::uuid))))))
with check (((bucket_id = 'ops'::text) AND (metadata ? 'restaurant_id'::text) AND (EXISTS ( SELECT 1
   FROM public.restaurant_members rm
  WHERE ((rm.auth_user_id = auth.uid()) AND (rm.restaurant_id = ((objects.metadata ->> 'restaurant_id'::text))::uuid))))));



  create policy "ops-audio read"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member((split_part(name, '/'::text, 1))::uuid, auth.uid())));



  create policy "ops-audio write"
  on "storage"."objects"
  as permissive
  for all
  to authenticated
using (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member((split_part(name, '/'::text, 1))::uuid, auth.uid())))
with check (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member((split_part(name, '/'::text, 1))::uuid, auth.uid())));



  create policy "ops_audio_read"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member(public.storage_restaurant_id(name), auth.uid())));



  create policy "ops_audio_write"
  on "storage"."objects"
  as permissive
  for all
  to authenticated
using (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member(public.storage_restaurant_id(name), auth.uid())))
with check (((bucket_id = 'ops-audio'::text) AND public.is_restaurant_member(public.storage_restaurant_id(name), auth.uid())));


CREATE TRIGGER protect_buckets_delete BEFORE DELETE ON storage.buckets FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();

CREATE TRIGGER protect_objects_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();


