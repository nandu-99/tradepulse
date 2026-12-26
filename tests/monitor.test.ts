import { createHmac } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { POST as hook } from "../src/app/api/grafana/webhook/route";
import { POST as run } from "../src/app/api/monitored-runs/route";
import { control, record } from "../src/services/monitor";

vi.mock("../src/services/monitor");
const key = "x".repeat(64);
const alert = {labels:{run_key:"1",tradepulse_rule:"severe"},status:"firing",
  startsAt:"2026-12-24T04:33:00Z",values:{A:48.5}};

function signed(alerts: unknown[], age = 0, secret = key) {
  vi.stubEnv("GRAFANA_WEBHOOK_SECRET",key);
  const timestamp = String(Math.floor(Date.now()/1000)-age);
  const body = JSON.stringify({alerts});
  const signature = createHmac("sha256",secret).update(timestamp+":"+body).digest("hex");
  return new Request("https://example.org",{method:"POST",body,headers:{
    "x-tradepulse-timestamp":timestamp,"x-grafana-alerting-signature":signature}});
}
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

test("rejects invalid, stale and future signatures",async () => {
  for (const request of [signed([alert],0,"wrong"),signed([alert],301),signed([alert],-302)]) {
    expect((await hook(request)).status).toBe(401);
  }
  expect(record).not.toHaveBeenCalled();
});
test("invalid group, data error and missing recovery time never enter history",async () => {
  for (const group of [[alert,alert],[{...alert,labels:{alertname:"DatasourceError"}}],[{...alert,status:"resolved"}]]) {
    expect((await hook(signed(group))).status).toBe(422);
  }
  expect(record).not.toHaveBeenCalled();
});
test("accepts a signed single-run transition",async () => {
  vi.mocked(record).mockResolvedValueOnce(true);
  expect((await hook(signed([alert]))).status).toBe(204);
  expect(record).toHaveBeenCalledWith({run:"1",status:"firing",start:"2026-12-24T04:33:00.000Z",end:null,value:48.5});
});
test("operators require authentication and cannot choose a preset",async () => {
  vi.stubEnv("OPERATOR_TOKEN",key);
  expect((await run(new Request("https://example.org?action=start"))).status).toBe(401);
  expect((await run(new Request("https://example.org?action=loss",{headers:{authorization:"Bearer "+key}}))).status).toBe(400);
  expect(control).not.toHaveBeenCalled();
});
