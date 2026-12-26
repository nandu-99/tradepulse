SELECT run_key, p99_ms
FROM tradepulse.operator_signal
WHERE p99_ms IS NOT NULL;
