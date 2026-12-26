const stack = "https://mellowpatio941.grafana.net";
export const grafana = {
  operations:
    process.env.GRAFANA_OPERATIONS_PUBLIC_URL || stack + "/d/tp-operations",
  performance:
    process.env.GRAFANA_REFERENCE_PUBLIC_URL || stack + "/d/tp-reference",
  analytics:
    process.env.GRAFANA_ANALYTICS_PUBLIC_URL || stack + "/d/tp-analytics",
  replay: process.env.GRAFANA_SHARED_PUBLIC_URL || stack + "/d/tp-shared",
};
