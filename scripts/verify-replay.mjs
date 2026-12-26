import assert from "node:assert/strict";

export async function verifyReplay(client, fixtures, tables) {
  const counts = await client.query(tables.map(table =>
    `select '${table}' as name, session_id, count(*)::int as n from tradepulse.${table} group by session_id`
  ).join(" union all "));
  for (const data of fixtures) {
    const id = data.sessions[0][0];
    for (const name of tables) {
      const row = counts.rows.find(r => r.name === name && r.session_id === id);
      assert.equal(row?.n, data[name].length, id + " " + name);
    }
  }
  const snapshots = [
    ["SIM-01", 0], ["SIM-01", 2047.05], ["SIM-01", 2300], ["SIM-01", 3600],
    ["baseline", 120], ["duplicate", 120], ["slow", 120], ["severe", 120], ["ack", 65],
    ["rejections", 119.99], ["feed", 120], ["feed", 151], ["loss", 121], ["volume", 120],
  ];
  const result = await client.query(`select tradepulse.replay_metrics(sid,t) m
    from unnest($1::text[], $2::bigint[]) with ordinality as cuts(sid,t,i) order by i`,
  [snapshots.map(([sid]) => sid), snapshots.map(([, time]) => Math.round(time * 1e6))]);
  const metrics = result.rows.map(row => row.m);
  for (const [i, m] of metrics.entries()) {
    const data = fixtures.find(f => f.sessions[0][0] === m.session);
    const point = data.equity_history.findLast(row => row[1] <= m.cursor_us);
    assert.equal(m.valuation.net, point[2]/100, "P&L " + snapshots[i]);
    assert.equal(m.valuation.drawdown, point[3]/100);
    assert.equal(m.pending, m.awaiting_ack + m.resting);
  }
  const [start, spike, recovery, end, normal, duplicate, slow, severe, ack, rejects, feed, resumed, loss, volume] = metrics;
  assert.equal(start.submitted, 1);
  assert.equal(start.first_fill_samples, 0);
  assert.equal(start.valuation.net, 0);
  assert.equal(end.submitted, 10000);
  assert.equal(end.pending_max_us, null);
  assert.ok(spike.rolling.p99_us > 40000 && recovery.rolling.p99_us < 10000);
  assert.deepEqual(normal.valuation, duplicate.valuation);
  assert.ok(slow.rolling.p99_us > 10000 && slow.rolling.p99_us < 40000);
  assert.ok(severe.rolling.p99_us > 40000);
  assert.equal(ack.awaiting_ack, 10);
  assert.equal(rejects.rolling.rejection_rate, 8);
  assert.ok(feed.valuation.stale && !resumed.valuation.stale);
  assert.ok(loss.valuation.net < -50000);
  assert.equal(volume.rolling.submitted, 3 * normal.rolling.submitted);
  const order = await client.query(`select status,filled_qty,avg_price_paise,first_fill_us,completion_us
    from tradepulse.order_snapshot('SIM-01',2047062000) where order_id='O-1042'`);
  const row = order.rows[0];
  assert.deepEqual([row.status, +row.filled_qty, +row.avg_price_paise, +row.first_fill_us, +row.completion_us],
    ["filled", 100, 145026, 48600, 62000]);
  for (const role of ["tradepulse_app","tradepulse_grafana"]) {
    const check = await client.query(`select has_table_privilege($1,'tradepulse.live_overview','select')
      and has_function_privilege($1,'tradepulse.replay_metrics(text,bigint)','execute')
      and not has_table_privilege($1,'tradepulse.orders','select,insert,update,delete') as ok`, [role]);
    assert.ok(check.rows[0].ok);
  }
  console.log({ orders: end.submitted, net: end.valuation.net, spike: spike.rolling, recovered: recovery.rolling.p99_us });
}
