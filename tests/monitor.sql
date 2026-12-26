begin;
set local search_path=tradepulse,pg_catalog;
do $$
declare
  r simulation_runs;
  n float8;
  t timestamptz := statement_timestamp()-interval '5 minutes';
begin
  select * into r from control_run('start',null);
  begin
    perform control_run('start',null);
    raise exception 'Concurrent run allowed';
  exception when unique_violation then null;
  end;
  select p99_ms into strict n from operator_signal;
  if n is null or n>=10 then raise exception 'Baseline failed'; end if;
  update simulation_runs set started_at=t where run_id=r.run_id;
  select p99_ms into strict n from operator_signal;
  if n is null or n<=40 then raise exception 'Severe delay missing'; end if;
  t:=t-interval '2 minutes';
  update simulation_runs set started_at=t where run_id=r.run_id;
  select p99_ms into strict n from operator_signal;
  if n is null or n>=10 then raise exception 'No recovery'; end if;
  perform receive_alert(r.run_id,'resolved',t+interval '2 minutes',t+interval '6 minutes',n);
  perform receive_alert(r.run_id,'firing',t+interval '2 minutes',null,48);
  perform receive_alert(r.run_id,'firing',t+interval '2 minutes',null,48);
  if (select count(*) from alert_events where run_id=r.run_id)<>2 or
     not exists(select from monitor_history where run_id=r.run_id and status='resolved')
    then raise exception 'Duplicate or out of order transitions'; end if;
  perform control_run('stop',r.run_id);
  if not exists(select from operator_signal where run_key='idle' and p99_ms=0)
    then raise exception 'Stop failed'; end if;
end $$;
rollback;
