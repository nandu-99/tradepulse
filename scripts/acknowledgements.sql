-- Apply after post-trade.sql and role setup. Keep the underlying fills immutable.
create table if not exists tradepulse.discrepancy_reviews (
  session_id text not null,
  venue text not null,
  execution_id text not null,
  reviewed_at timestamptz not null default statement_timestamp(),
  primary key (session_id, venue, execution_id)
);
revoke all on tradepulse.discrepancy_reviews from public;
grant select on tradepulse.discrepancy_reviews to tradepulse_app;

create or replace function tradepulse.acknowledge_discrepancy(sid text, exchange_name text, eid text)
returns timestamptz language plpgsql security definer
set search_path = pg_catalog, tradepulse, pg_temp as $$
begin
  if not exists (select from tradepulse.comparison
    where session_id = sid and venue = exchange_name and execution_id = eid
    and cardinality(flags) > 0) then return null; end if;
  insert into tradepulse.discrepancy_reviews(session_id,venue,execution_id)
    values(sid,exchange_name,eid) on conflict do nothing;
  return (select reviewed_at from tradepulse.discrepancy_reviews
    where session_id = sid and venue = exchange_name and execution_id = eid);
end
$$;
revoke all on function tradepulse.acknowledge_discrepancy(text,text,text) from public;
grant execute on function tradepulse.acknowledge_discrepancy(text,text,text) to tradepulse_monitor;
