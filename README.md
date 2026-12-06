# Helpy customer website

Desktop customer experience connected to contracts observed in the Helpy Android application.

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

The Helpy backend is always enabled and defaults to `https://admin.helpyapp.tech/api/v1`. Override `VITE_HELPY_API_BASE` only when intentionally targeting another Helpy environment. Signed-in customers can choose an appointment and pay for one service at a time through the existing Helpy booking and Tap checkout. The multi-service booking integration is available only in the local sandbox.
#trying out chappie deployment
