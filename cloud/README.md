# Internet transport

The Windows app and the HTTPS phone UI each open an outbound WebSocket. An ephemeral room identifier travels in the WebSocket subprotocol header. The laptop generates a new room and temporary key pair every time the user enables Internet mode. The QR fragment binds that room to the laptop public key.

The Worker maps each room to one Durable Object, with one host socket and one phone socket. Its hibernation handlers forward bounded JSON envelopes, enforce rate and size limits and drop offline messages. There is no database of commands. Cloudflare can observe connection metadata and message sizes. The phone trusts the HTTPS site delivering its JavaScript. Do not add third-party scripts to the phone app.

Only the laptop can approve requests. It encrypts a six-digit challenge for the requesting phone. After approval, the laptop checks the active session, increasing sequence number and supported command list on each command. The local admin routes are never reachable over this transport. Clients must never automatically retry a command on reconnect.

## Publishing

1. Deploy `worker.mjs` as a module Worker named `relay-link` with compatibility date `2027-01-02` or later. Use the following Worker upload metadata for the first deployment. Omit migrations when updating the same class.

```json
{
  "main_module": "worker.mjs",
  "compatibility_date": "2027-01-02",
  "bindings": [{"type":"durable_object_namespace","name":"ROOMS","class_name":"Room"}],
  "migrations": {"new_tag":"v1","steps":[{"new_sqlite_classes":["Room"]}]},
  "observability": {"enabled":true,"head_sampling_rate":0.05,"traces":{"enabled":true,"head_sampling_rate":0.01}}
}
```

2. Enable the workers.dev route. Check that `GET /health` reports protocol 1. If forking, replace the Worker hostname in `Relay/internet.js`, `Relay/public/net.js` and `website/_headers`, and the phone origin in `Relay/internet.js` and `cloud/worker.mjs`.
3. Run `./build.ps1` from the repository root with PowerShell 7. Publish the complete `website` directory, including generated `remote/` assets and `_headers`, to the relay-remote Pages production project.
4. Check the ZIP and test one pairing, a status request and disconnect. Keep pairing links out of logs. Monitor Worker and Durable Object usage in Cloudflare.
