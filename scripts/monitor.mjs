const [, , action, id] = process.argv;
if (!["start","stop","status"].includes(action) || (action === "stop" && !/^[1-9]\d*$/.test(id))) {
  throw Error("Use start, status or stop <run id>");
}
const url = new URL("https://tradepulse-pi.vercel.app/api/monitored-runs");
url.searchParams.set("action", action);
if (action === "stop") url.searchParams.set("id",id);
const response = await fetch(url, {method:"POST", redirect:"error", signal:AbortSignal.timeout(15000),
  headers:{Authorization:"Bearer " + process.env.OPERATOR_TOKEN}});
if (!response.ok) throw Error("Operator request failed: " + response.status);
console.table(await response.json());
