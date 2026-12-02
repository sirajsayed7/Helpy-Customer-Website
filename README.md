# Helpy customer website

Helpy customer website with desktop browsing, a phone app download page, and an opt-in phone website preview. The migration follows the [Helpy Customer App source](https://github.com/Sleping-in/Helpy-Customer-App).

## Documentation

- [Agent handoff](AGENT_HANDOFF.md)
- [Verified backend integration audit](BACKEND_INTEGRATION_AUDIT.md)
- [APK endpoint inventory](APK_ENDPOINT_INVENTORY.md)
- [Secure chat backend contract](CHAT_BACKEND_CONTRACT.md)

## Local development

```powershell
npm install
Copy-Item .env.example .env
npm run dev -- --host 127.0.0.1 --port 4173
```

The Helpy backend defaults to `https://admin.helpyapp.tech/api/v1`. Vite development sends API calls through the configured proxy.

The migration preview uses read-only booking quotes by default. For a local fixture or test backend, start Vite on a loopback host with `VITE_HELPY_BOOKING_SANDBOX=1` and set `VITE_HELPY_PROXY_TARGET` to the loopback API origin. Hosted checkout verifies Tap test mode and the server-confirmed amount.

## Checkout release verification

Use the current Laravel revision on an isolated test database with a controlled OTP inbox, an available provider and slot, and a Tap test merchant. Configure Tap to return the browser to the origin that initiated checkout and to reach the test backend’s webhook. Confirm that sign-in, reservation, payment return, and a retry all agree with the booking and payment status returned by Laravel.

The production build keeps migration booking and payment writes disabled until this test passes and the replacement checkout is enabled for the release candidate. The existing live website currently offers its older checkout.
