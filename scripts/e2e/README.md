# End-to-end checks

Run only against a throwaway staging install with an empty database (they create accounts and records).

1. On the VPS, start a separate compose project on port 3101 with `.env`: `HOSTED=true`, `ALLOW_SIGNUP=true`,
   `PADDLE_WEBHOOK_SECRET=e2e-webhook-secret`, `PADDLE_PRICE_PRO=pri_e2e_pro`,
   `PADDLE_PRICE_KASORA_PRO=pri_e2e_kasora`, `PADDLE_PRICE_CREWORA_PRO=pri_e2e_crewora PADDLE_PRICE_ALL_PRO=pri_e2e_all`, a random `POSTGRES_PASSWORD`, a dummy `JEV_API_KEY`.
2. Open a tunnel to `localhost:3101`, then from this folder:

```
playwright-cli -s=e2e open http://localhost:3101/signup
playwright-cli -s=e2e run-code "$(cat flows.js)"
playwright-cli -s=e2e run-code "$(cat clicks.js)"
```

Both print `FAIL` lines for anything broken. Remove the staging project afterwards (`down -v`).

`shots.js` re-takes the pictures on the home page; `fake-shots.js` answers its classification calls. See the comment at the top of `shots.js`.
