set local search_path = tradepulse, pg_catalog;

create table instruments(symbol text primary key);
insert into instruments values ('RELIANCE'),('TCS'),('INFY'),('HDFCBANK'),('ICICIBANK');
create table strategies(strategy text primary key);
insert into strategies values ('Market Making'),('Momentum'),('Mean Reversion');
create table sessions(
  session_id text primary key, scenario text not null, seed integer not null,
  start_time timestamptz not null, duration_s integer not null check(duration_s > 0),
  fixture_hash text not null
);
create table simulation_runs(
  run_id bigint generated always as identity primary key,
  session_id text not null references sessions, started_at timestamptz not null,
  ends_at timestamptz not null check(ends_at > started_at)
);
create table orders(
  session_id text references sessions, order_id text,
  symbol text not null references instruments, strategy text not null references strategies,
  side text not null check(side in ('buy','sell')), qty integer not null check(qty>0),
  mid_paise integer not null check(mid_paise>0), limit_paise integer check(limit_paise>0),
  submitted_us bigint not null check(submitted_us>=0), primary key(session_id,order_id)
);
create index orders_time on orders(session_id,submitted_us);
create index orders_symbol on orders(session_id,symbol,submitted_us);
create table order_events(
  session_id text, order_id text, offset_us bigint check(offset_us>=0),
  kind text check(kind in ('submitted','acknowledged','rejected','partial','filled','cancelled')),
  reason text, primary key(session_id,order_id,offset_us,kind),
  foreign key(session_id,order_id) references orders
);
create index events_time on order_events(session_id,offset_us);
create table market_prices(
  session_id text references sessions, symbol text references instruments,
  offset_us bigint check(offset_us>=0), mid_paise integer not null check(mid_paise>0),
  primary key(session_id,symbol,offset_us)
);
create table raw_executions(
  session_id text not null, execution_id text not null, order_id text not null,
  offset_us bigint not null check(offset_us>=0), qty integer not null check(qty>0),
  price_paise integer not null check(price_paise>0), fee_paise integer not null check(fee_paise>=0),
  foreign key(session_id,order_id) references orders
);
create table executions(like raw_executions including constraints,
  primary key(session_id,execution_id), foreign key(session_id,order_id) references orders);
create table exchange_executions(like raw_executions including constraints,
  primary key(session_id,execution_id), foreign key(session_id) references sessions);
alter table raw_executions add column receipt_id bigint generated always as identity primary key;
create index raw_keys on raw_executions(session_id,execution_id);
create index fills_time on executions(session_id,offset_us);
create index fills_order on executions(session_id,order_id,offset_us);
create table position_history(
  session_id text, execution_id text, symbol text not null references instruments,
  strategy text not null references strategies, offset_us bigint not null,
  quantity integer not null, avg_paise numeric not null, realized_paise numeric not null,
  fees_paise bigint not null, primary key(session_id,execution_id),
  foreign key(session_id,execution_id) references executions
);
create index position_time on position_history(session_id,symbol,strategy,offset_us desc,execution_id desc);
create table equity_history(
  session_id text references sessions, offset_us bigint, net_paise bigint not null,
  drawdown_paise bigint not null check(drawdown_paise>=0), primary key(session_id,offset_us)
);
--> statement-breakpoint
create function order_snapshot(sid text, cursor_us bigint)
returns table(order_id text,symbol text,strategy text,side text,qty int,mid_paise int,limit_paise int,
 submitted_us bigint,status text,reason text,ack_us bigint,first_fill_us bigint,completion_us bigint,
 filled_qty bigint,remaining_qty bigint,avg_price_paise numeric,slippage_bps numeric,
 pending_age_us bigint,partial_age_us bigint)
language sql stable security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
with events as (
  select order_id, min(offset_us) filter(where kind='acknowledged') ack,
    bool_or(kind='rejected') rejected, bool_or(kind='cancelled') cancelled, max(reason) reason
  from order_events where session_id=sid and offset_us<=cursor_us group by order_id
), fills as (
  select order_id,min(offset_us) first_at,max(offset_us) last_at,sum(qty) filled,
    sum(qty::bigint*price_paise)::numeric/sum(qty) avg_px
  from executions where session_id=sid and offset_us<=cursor_us group by order_id
)
select o.order_id,symbol,strategy,side,qty,mid_paise,limit_paise,submitted_us,
  case when rejected then 'rejected' when cancelled then 'cancelled' when filled=qty then 'filled'
       when filled>0 then 'partial' when ack is not null then 'acknowledged' else 'submitted' end,
  e.reason,ack-submitted_us,first_at-submitted_us,case when filled=qty then last_at-submitted_us end,
  coalesce(filled,0),qty-coalesce(filled,0),avg_px,
  (avg_px-mid_paise)*(case when side='buy' then 10000 else -10000 end)/mid_paise,
  case when not rejected and not cancelled and filled is null then cursor_us-submitted_us end,
  case when not cancelled and filled<qty then cursor_us-last_at end
from orders o join events e using(order_id) left join fills using(order_id)
where o.session_id=sid and submitted_us<=cursor_us
$$;

create function valuation(sid text,cursor_us bigint) returns jsonb
language sql stable security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
with books as (
  select distinct on (symbol,strategy) * from position_history
  where session_id=sid and offset_us<=cursor_us order by symbol,strategy,offset_us desc,execution_id desc
), marks as (
  select distinct on (symbol) symbol,mid_paise,offset_us from market_prices
  where session_id=sid and offset_us<=cursor_us order by symbol,offset_us desc
), totals as (
  select coalesce(sum(realized_paise),0) realized,coalesce(sum(fees_paise),0) fees,
    coalesce(sum(quantity*(mid_paise-avg_paise)),0) unrealized,
    count(*) filter(where quantity<>0 and mid_paise is null)>0 incomplete
  from books left join marks using(symbol)
), feed as (select cursor_us-min(offset_us) age from marks)
select jsonb_build_object('realized',round(realized/100,2),'fees',fees/100,
  'unrealized',case when not incomplete then round(unrealized/100,2) end,
  'net',case when not incomplete then round((realized+unrealized-fees)/100,2) end,
  'incomplete',incomplete,'feed_age_us',age,'stale',age is null or age>30000000,
  'drawdown', (select drawdown_paise/100.0 from equity_history where session_id=sid
                and offset_us<=cursor_us order by offset_us desc limit 1))
from totals cross join feed
$$;

create function replay_metrics(sid text,cursor_us bigint) returns jsonb
language sql stable security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
with stats as (
  select count(*) submitted,count(*) filter(where status='filled') filled,
    count(*) filter(where status='rejected') rejected,count(first_fill_us) samples,
    percentile_cont(array[0.5,0.95,0.99]) within group(order by first_fill_us) ff,
    percentile_cont(array[0.5,0.95,0.99]) within group(order by ack_us) ack,
    count(pending_age_us) pending,count(*) filter(where status='submitted') waiting,
    count(*) filter(where status='acknowledged') resting,count(partial_age_us) partial,
    percentile_cont(0.95) within group(order by pending_age_us) p95,max(pending_age_us) oldest,
    sum(slippage_bps*filled_qty*mid_paise)/nullif(sum(filled_qty*mid_paise),0) slip,
    count(*) filter(where submitted_us>cursor_us-60000000) recent,
    count(*) filter(where submitted_us>cursor_us-60000000 and status='rejected') recent_rejected,
    count(*) filter(where submitted_us+first_fill_us>cursor_us-60000000) recent_samples,
    percentile_cont(0.99) within group(order by first_fill_us)
      filter(where submitted_us+first_fill_us>cursor_us-60000000) recent_p99
  from order_snapshot(sid,cursor_us)
)
select jsonb_build_object(
  'session',sid,'cursor_us',cursor_us,'as_of',start_time+cursor_us*interval '1 microsecond',
  'submitted',submitted,'filled',filled,'rejected',rejected,
  'fill_rate',100.0*filled/nullif(submitted,0),'rejection_rate',100.0*rejected/nullif(submitted,0),
  'first_fill_samples',samples,'first_fill_us',ff,'ack_us',ack,'pending',pending,
  'awaiting_ack',waiting,'resting',resting,'partial',partial,'pending_p95_us',p95,'pending_max_us',oldest,
  'slippage_bps',slip,'valuation',valuation(sid,cursor_us),
  'rolling',jsonb_build_object('samples',recent_samples,'p99_us',recent_p99,'submitted',recent,
    'rejected',recent_rejected,'rejection_rate',100.0*recent_rejected/nullif(recent,0),
    'orders_per_s',recent/nullif(least(cursor_us/1000000.0,60),0),
    'fills_per_s',(select count(*) from executions where session_id=sid
      and offset_us>cursor_us-60000000 and offset_us<=cursor_us)/nullif(least(cursor_us/1000000.0,60),0)))
from stats cross join sessions where session_id=sid and cursor_us between 0 and duration_s*1000000::bigint
$$;

revoke execute on function order_snapshot(text,bigint),valuation(text,bigint),replay_metrics(text,bigint) from public;

create view replay_clock as
select session_id,statement_timestamp() observed_at,
  floor(extract(epoch from statement_timestamp())*1000000)::bigint % (duration_s*1000000::bigint) cursor_us
from sessions where session_id='SIM-01';

create view live_overview as
select observed_at,replay_metrics(session_id,cursor_us) metrics from replay_clock;

create view live_events as
select e.*,s.start_time+e.offset_us*interval '1 microsecond' exchange_time,
  c.observed_at-(c.cursor_us-e.offset_us)*interval '1 microsecond' as time
from replay_clock c join sessions s using(session_id) join order_events e using(session_id)
where e.offset_us<=c.cursor_us;
