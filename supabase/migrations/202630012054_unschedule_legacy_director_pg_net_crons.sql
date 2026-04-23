-- Guardrail: remove legacy Director DB cron jobs that depended on pg_net/net.http_post.
-- These jobs fail before any HTTP call when the net schema is not installed and can
-- quickly fill cron.job_run_details on small Supabase plans.
--
-- Current supported Director entrypoints are the Edge/Next routes in the app layer,
-- protected by DIRECTOR_NOTIFIER_SECRET; this migration intentionally does not
-- install pg_net and does not touch unrelated cron jobs.

do $$
declare
  legacy_job record;
begin
  if to_regclass('cron.job') is null then
    return;
  end if;

  for legacy_job in
    execute $sql$
      select jobid, jobname
      from cron.job
      where jobname in (
        'director-engine-every-2m',
        'director-notifier-every-2m'
      )
    $sql$
  loop
    perform cron.unschedule(legacy_job.jobid);
  end loop;
end $$;
