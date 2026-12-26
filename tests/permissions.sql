-- Disposable seeded test database only.
begin;
do $$
declare reader text;
begin
  foreach reader in array array['tradepulse_app','tradepulse_grafana'] loop
    if has_function_privilege(reader,'tradepulse.control_run(text,bigint)','execute')
      or has_function_privilege(reader,'tradepulse.receive_alert(bigint,text,timestamptz,timestamptz,float8)','execute')
      or has_function_privilege(reader,'tradepulse.acknowledge_discrepancy(text,text,text)','execute')
      or has_table_privilege(reader,'tradepulse.discrepancy_reviews','insert,update,delete')
      or has_table_privilege(reader,'tradepulse.alert_events','insert,update,delete')
      then raise exception 'Unexpected operator privileges for %',reader; end if;
  end loop;
end $$;
set local role tradepulse_monitor;
do $$
declare reviewed timestamptz;
begin
  reviewed := tradepulse.acknowledge_discrepancy('SIM-01','SIMEX','E-07501-1');
  if reviewed is null or reviewed is distinct from tradepulse.acknowledge_discrepancy('SIM-01','SIMEX','E-07501-1')
    or tradepulse.acknowledge_discrepancy('SIM-01','SIMEX','unknown') is not null
    then raise exception 'Invalid review'; end if;
end $$;
set local role tradepulse_app;
do $$
begin
  if (select count(*) from tradepulse.discrepancy_reviews) <> 1
    or jsonb_array_length(tradepulse.closing_details('SIM-01')->'issues') <> 1
    then raise exception 'Review changed comparison'; end if;
end $$;
rollback;
