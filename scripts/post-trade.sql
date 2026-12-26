-- Fixed synthetic sessions only. One simulated venue (SIMEX) in this fixture.
create or replace view tradepulse.closing_books as
with books as (
 select distinct on(session_id,symbol,strategy) *
 from tradepulse.position_history order by session_id,symbol,strategy,offset_us desc,execution_id desc
), marks as (
 select distinct on(session_id,symbol) session_id,symbol,mid_paise
 from tradepulse.market_prices order by session_id,symbol,offset_us desc
)
select session_id,symbol,strategy,quantity,avg_paise/100 cost,mid_paise/100.0 mark,
 realized_paise/100 realized,quantity*(mid_paise-avg_paise)/100 unrealized,
 fees_paise/100.0 fees,(realized_paise+quantity*(mid_paise-avg_paise)-fees_paise)/100 net
from books left join marks using(session_id,symbol);

create or replace view tradepulse.closing_curve as
select distinct on(session_id,ceil(offset_us/60000000.0))
 session_id,start_time+ceil(offset_us/60000000.0)*interval '1 minute' as time,
 ceil(offset_us/60000000.0)::int as minute,net_paise/100.0 net,drawdown_paise/100.0 drawdown
from tradepulse.equity_history join tradepulse.sessions using(session_id)
order by session_id,ceil(offset_us/60000000.0),offset_us desc;

create or replace view tradepulse.comparison as
with receipts as (
 select session_id,execution_id,count(*) copies,
 jsonb_agg(jsonb_build_object('order',order_id,'qty',qty,'price',price_paise/100.0,'at',offset_us,'fee',fee_paise/100.0) order by receipt_id) records
 from tradepulse.raw_executions group by session_id,execution_id
), venue as (
 select session_id,execution_id,jsonb_build_object('order',order_id,'qty',qty,'price',price_paise/100.0,'at',offset_us,'fee',fee_paise/100.0) record
 from tradepulse.exchange_executions
)
select session_id,'SIMEX'::text venue,execution_id,records,record as exchange,
 array_remove(array[
 case when copies>1 then 'Duplicate' end,
 case when copies is null then 'Exchange only' end,
 case when record is null then 'Internal only' end,
 case when exists(select from jsonb_array_elements(records) r where r->'qty'<>record->'qty') then 'Quantity' end,
 case when exists(select from jsonb_array_elements(records) r where r->'price'<>record->'price') then 'Price' end
 ],null) flags
from receipts full join venue using(session_id,execution_id);

create or replace function tradepulse.closing_details(sid text) returns jsonb
language sql stable security definer set search_path=pg_catalog,tradepulse,pg_temp as $$
with checks as materialized (select * from comparison where session_id=sid)
select jsonb_build_object(
 'executions',(select count(*) from executions where session_id=sid),
 'peak',(select max(first_fill_us) from order_snapshot(sid,duration_s*1000000::bigint)),
 'matched',(select count(*) from checks where cardinality(flags)=0),
 'issues',coalesce((select jsonb_agg(to_jsonb(c)-'session_id' order by execution_id) from checks c where cardinality(flags)>0),'[]'::jsonb),
 'books',(select jsonb_agg(to_jsonb(b)-'session_id' order by symbol,strategy) from closing_books b where session_id=sid),
 'curve',(select jsonb_agg(jsonb_build_object('minute',minute,'net',net) order by minute) from closing_curve where session_id=sid))
from sessions where session_id=sid and sid in ('SIM-01','baseline','slow','severe','rejections','feed','duplicate','mismatch','loss','volume')
$$;
revoke execute on function tradepulse.closing_details(text) from public;
grant execute on function tradepulse.closing_details(text) to tradepulse_app;
grant select on tradepulse.closing_books,tradepulse.closing_curve to tradepulse_grafana;

create or replace view tradepulse.reference_trades as
select session_id,execution_id,order_id,offset_us,symbol,side,e.qty,e.price_paise/100.0 price
from tradepulse.executions e join tradepulse.orders using(session_id,order_id)
where session_id='SIM-01';
grant select on tradepulse.reference_trades to tradepulse_grafana;
