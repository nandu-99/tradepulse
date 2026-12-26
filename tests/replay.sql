begin;
set local search_path=tradepulse,pg_catalog;
insert into sessions values ('test','pending',42,now(),60,'test');
insert into orders
select 'test',i::text,'TCS','Momentum',case when i%2=0 then 'buy' else 'sell' end,
  100,10000,null,0 from generate_series(1,100) i;
insert into order_events select session_id,order_id,0,'submitted',null from orders where session_id='test';
insert into order_events select session_id,order_id,500,'acknowledged',null from orders
where session_id='test' and order_id::int<=95;
insert into executions select session_id,order_id,order_id,2000,100,
  case when side='buy' then 10005 else 9995 end,100 from orders
where session_id='test' and order_id::int<=90;
do $$
declare m jsonb := replay_metrics('test',5000000);
begin
  if not (m @> '{"pending":10,"awaiting_ack":5,"resting":5,"first_fill_samples":90,
    "pending_p95_us":5000000,"pending_max_us":5000000,"slippage_bps":5}'
    and (m->'first_fill_us'->>2)::float=2000 and m=replay_metrics('test',5000000)) then
    raise exception 'Pending or latency mismatch';
  end if;
  if exists(select 1 from order_snapshot('SIM-01',2047050000) where order_id='O-1042'
    and (status<>'partial' or filled_qty<>40 or completion_us is not null or pending_age_us is not null)) then
    raise exception 'Future fill leaked';
  end if;
end $$;
set local role tradepulse_app;
select metrics->>'session' as shared from tradepulse.live_overview;
set local role tradepulse_grafana;
select count(*) as future_events from tradepulse.live_events where time>statement_timestamp();
rollback;
