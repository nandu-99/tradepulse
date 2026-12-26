-- Run only on the disposable seeded test database.
begin;
set local role tradepulse_app;
do $$
declare id text; details jsonb; totals jsonb;
begin
 foreach id in array array['SIM-01','baseline','slow','severe','rejections','feed','duplicate','mismatch','loss','volume'] loop
   details := tradepulse.closing_details(id);
   totals := tradepulse.replay_metrics(id,case when id='SIM-01' then 3600000000 else 360000000 end);
   if details is null or details <> tradepulse.closing_details(id)
      or (details#>>'{curve,-1,net}')::numeric is distinct from (totals#>>'{valuation,net}')::numeric
      or (select round(sum((b->>'net')::numeric),2) from jsonb_array_elements(details->'books') b) is distinct from (totals#>>'{valuation,net}')::numeric
      or jsonb_array_length(details->'issues') <> (case id when 'SIM-01' then 1 when 'duplicate' then 1 when 'mismatch' then 4 else 0 end)
   then raise exception 'Closing results diverged for %', id;
   end if;
 end loop;
 if tradepulse.closing_details('operator') is not null then raise exception 'Unexpected session'; end if;
end $$;
rollback;
