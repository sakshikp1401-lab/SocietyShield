# Connecting a utility feed

The workspace polls every 30 seconds while open. The browser can throttle background tabs. The resident can opt into browser notifications. Closing the page stops polling. No push service runs in the background.

An operator verifies the supplier and the society before enrolling a gateway. There is no automatic MSEDCL data entitlement. The public dashboard link shows provider reports and does not indicate a specific flat's current power state. An authorized feed adapter should send only events for the mapped service area.

## Provisioning

1. Generate a separate random 32-byte key for each service and society in the operator's secret manager. Encode as 64 lowercase hex characters and configure the gateway. Do not put it in the app, URLs, logs or source control.
2. Store only SHA-256 of the UTF-8 encoded hex string in private.utility_sources.key_digest, as bytea, with the verified society_id and kind (water or power). Use the privileged database console. Disable the row or replace the digest to revoke the key.
3. Enable societies.sensor_water after installation and calibration. The default low threshold is 20 percent. Recovery requires five percentage points above the threshold. This is a level alert, not a prediction of supply duration. The UI labels readings older than 15 minutes overdue.

## Gateway contract

Send HTTPS POST to the project's /rest/v1/rpc/report_utility endpoint with the Supabase publishable key in apikey, the gateway secret in x-utility-key and application/json content type. Never send a service-role credential. The server derives the society and type from the gateway credential. Keep clocks synchronized. Observations more than 24 hours old or over two minutes ahead are rejected. Use a current ISO timestamp instead of the placeholders.

Water example

```json
{"observed":"<UTC timestamp>","reading":18}
```

Power example

```json
{"observed":"<UTC timestamp>","power_status":"planned","note":"Maintenance window 10 AM–11 AM IST"}
```

Power status accepts planned, outage or restored. Planned updates require a note. Keep the note stable for repeated observations and omit personal information. Return values are alert for a change, updated for a new observation with no change and ignored for duplicates or older samples. Retry transient failures with the original timestamp. The board displays the eight most recent alerts. Use staff notices for supply schedules until equipment and provider access are connected.
