set local search_path = tradepulse, pg_catalog;

create function latency_series(cut bigint, origin timestamptz)
returns table("time" timestamptz, orders_s float8, executions_s float8, samples bigint,
  p50_ms float8, p95_ms float8, p99_ms float8, ack_p99_ms float8)
language sql stable security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
with ticks as (
  select generate_series(10000000::bigint, least(cut,3600000000),10000000) t
), observations as (
  select submitted_us at_us,'order' kind,null::bigint delay from orders
    where session_id='SIM-01' and submitted_us<=cut
  union all
  select offset_us,'execution',null from executions where session_id='SIM-01' and offset_us<=cut
  union all
  select submitted_us+first_fill_us,'fill',first_fill_us from order_snapshot('SIM-01',cut) where first_fill_us is not null
  union all
  select e.offset_us,'ack',e.offset_us-o.submitted_us from order_events e join orders o using(session_id,order_id)
    where session_id='SIM-01' and kind='acknowledged' and e.offset_us<=cut
), buckets as (
  select t, count(*) filter(where kind='order')/least(60,t/1000000)::float8 os,
    count(*) filter(where kind='execution')/least(60,t/1000000)::float8 es,
    count(*) filter(where kind='fill') n,
    percentile_cont(array[0.5,0.95,0.99]) within group(order by delay) filter(where kind='fill') ff,
    percentile_cont(0.99) within group(order by delay) filter(where kind='ack') ack
  from ticks left join (
    select kind,delay,((at_us+9999999)/10000000+k)*10000000 bucket
    from observations cross join generate_series(0,5) k
  ) b on b.bucket=t group by t
)
select origin+t*interval '1 microsecond',os,es,n,ff[1]/1000,ff[2]/1000,ff[3]/1000,ack/1000
from buckets order by t
$$;

create view reference_latency as select * from latency_series(3600000000,'2026-12-24 10:00:00+05:30');
create view shared_latency as
select s.* from replay_clock c cross join lateral latency_series(c.cursor_us,
  c.observed_at-c.cursor_us*interval '1 microsecond') s;

alter table simulation_runs add column stopped_at timestamptz;
create table incidents(
  run_id bigint primary key references simulation_runs,
  firing_at timestamptz not null, resolved_at timestamptz,
  acknowledged_at timestamptz, check(resolved_at is null or resolved_at>=firing_at)
);
create table alert_events(
  run_id bigint references incidents, state text check(state in ('firing','resolved','interrupted')),
  event_at timestamptz not null, received_at timestamptz not null default clock_timestamp(),
  p99_ms float8, primary key(run_id,state)
);

create function control_run(action text, target bigint)
returns simulation_runs language plpgsql security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
declare r simulation_runs;
begin
  perform pg_advisory_xact_lock(824024);
  if action='start' then
    if exists(select from simulation_runs where stopped_at is null and ends_at>clock_timestamp()) then
      raise exception 'Active run' using errcode='23505';
    end if;
    insert into simulation_runs(session_id,started_at,ends_at)
      values('SIM-01',statement_timestamp(),statement_timestamp()+interval '8 minutes') returning * into r;
  elsif action='stop' then
    update simulation_runs set stopped_at=coalesce(stopped_at,clock_timestamp())
      where run_id=target returning * into r;
  end if;
  return r;
end $$;

create view operator_signal as
with current_run as (
  select run_id,1860000000+floor(extract(epoch from (statement_timestamp()-started_at))*1000000)::bigint cut
  from simulation_runs where started_at<=statement_timestamp() and ends_at>statement_timestamp()
    and stopped_at is null order by started_at desc limit 1
), signal as materialized (
  select run_id, replay_metrics('SIM-01',cut)->'rolling' window_stats from current_run
)
select coalesce(run_id::text,'idle') run_key,
  case when run_id is null then 0::float8 when (window_stats->>'samples')::int>=30
    then (window_stats->>'p99_us')::float8/1000 end p99_ms
from (values(1)) x(dummy) left join signal on true;

create function receive_alert(target bigint, state_in text, started timestamptz, finished timestamptz, value_ms float8)
returns boolean language plpgsql security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
declare r simulation_runs;
begin
  select * into r from simulation_runs where run_id=target for update;
  if not found or started<r.started_at or started>=r.ends_at or started>clock_timestamp()+interval '30 seconds'
     or state_in not in ('firing','resolved') then return false; end if;
  if state_in='resolved' then
    if finished is null or finished<started or finished>clock_timestamp()+interval '30 seconds' then return false; end if;
    if finished>=least(r.ends_at,r.stopped_at) then state_in:='interrupted'; end if;
  end if;
  insert into incidents(run_id,firing_at,resolved_at)
    values(target,started,case when state_in='resolved' then finished end)
    on conflict(run_id) do update set resolved_at=coalesce(incidents.resolved_at,excluded.resolved_at)
    where incidents.firing_at=excluded.firing_at;
  if not found then return false; end if;
  insert into alert_events(run_id,state,event_at,p99_ms)
    values(target,state_in,case when state_in='firing' then started else finished end,value_ms)
    on conflict do nothing;
  return true;
end $$;

create view monitor_history as
select r.run_id,r.started_at,r.ends_at,r.stopped_at,i.firing_at,i.resolved_at,
  case when i.resolved_at is not null then 'resolved'
    when stopped_at is not null or ends_at<=statement_timestamp() then 'ended'
    when i.firing_at is not null then 'firing' else 'running' end status,
  (select count(*) from alert_events e where e.run_id=r.run_id) webhook_events
from simulation_runs r left join incidents i using(run_id);

revoke execute on function latency_series(bigint,timestamptz),control_run(text,bigint),
  receive_alert(bigint,text,timestamptz,timestamptz,float8) from public;
