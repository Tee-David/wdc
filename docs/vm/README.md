# wdc on the WDC Projects VM

Since 2026-11-08 the site runs on the OCI VM **WDC Projects** (tenancy
web3aether, 92.5.43.199), in place of Vercel.

| Thing | Value |
|---|---|
| Folder | `/srv/projects/wdc/` (system user `wdc`) |
| Releases | `/srv/projects/wdc/releases/<commit>/`, `current` links to the running one |
| Env | `/etc/wdc/env` (root:wdc 640), copied from Vercel production; `MAIL_SECRETS_KEY` and `CRON_SECRET` from Doppler `wdc/prd` |
| App | `wdc-web.service`, `next start` on 127.0.0.1:3410, memory cap 1.5 GB |
| Ingress | Cloudflare Tunnel `wdc` (`wdc-cloudflared.service`, token in `/etc/wdc/tunnel.env`). No open ports. |
| DNS | Cloudflare zones `wedigcreativity.com` (primary since 2026-11-22) and `wedigcreativity.com.ng` (wdc account). In both, `@` and `www` are proxied CNAMEs to the tunnel and `www` redirects to the apex. `.com.ng` pages 301 to `.com` (not `/api/`). Mail for both domains is on Truehost das131 (`mail.<domain>`, DNS only). |
| Cron | `wdc-cron-daily.timer` (03:40 UTC) calls `/api/cron/daily` with `CRON_SECRET`. On since the cutover (2026-11-08 00:18 UTC); Vercel no longer hosts wdc. |

## Deploy

Automatic. `frontend-autodeploy@wdc.timer` checks GitHub `main` every 5 minutes
(files in `autodeploy/`). When `frontend/` changed, it unpacks the commit to
`releases/<sha>/`, builds it as user `wdc` with `bin/wdc-build.sh`, restarts
`wdc-web` and checks health. On a failed build or health check the old release
keeps serving and the commit is marked `.failed-<sha>`.

- Pulls with the read-only deploy key `/srv/projects/wdc/.ssh/wdc_deploy_key`.
- Logs: `journalctl -u frontend-autodeploy@wdc`.
- Deploy now: `sudo systemctl start frontend-autodeploy@wdc`.

## Other frontends on this VM (since 2026-12-05)

Vercel blocked the team `david-taiwos-projects` on 2026-12-04 (fair-use, CPU) until 2027-01-03.
Its sites moved here. Each uses the same `frontend-autodeploy` (checks `main` every 5 minutes),
its own system user, its own Cloudflare Tunnel and a 127.0.0.1 port. Vercel projects and their
deploy workflows are kept but switched off (workflows disabled through the GitHub API).

| Site | User / folder | Port | App unit | Tunnel unit | Source in repo | Env |
|---|---|---|---|---|---|---|
| www.litchconsulting.com | `litchweb` `/srv/projects/litch-web` | 3411 | `litch-web` | `litch-web-cloudflared` | `Tee-David/litchconsulting` `frontend/` | `/etc/litchweb/env` |
| www.meridianglobaltrainings.com | `mgtweb` `/srv/projects/mgt-web` | 3412 | `mgt-web` | `mgt-web-cloudflared` | `Tee-David/mgt` (pnpm workspace) | `/etc/mgtweb/env` |
| www.harizeglobal.com | `harize` `/srv/projects/harize` | 3413 | `harize-web` | `harize-cloudflared` | `Tee-David/wdc-projects` `projects/harize/frontend/` | `/etc/harize/env` (empty, as on Vercel) |
| www.rankindeed.com | `rankindeed` `/srv/projects/rankindeed` | 3414 | `rankindeed-web` | `rankindeed-cloudflared` | `Tee-David/rankindeed` `marketing/` (`vm-server.mjs`, no build) | `/etc/rankindeed/env` |

- Configs: `/etc/frontend-autodeploy/<user>.conf`. Build scripts: `/srv/projects/<folder>/bin/build.sh`.
  Optional config keys: `ARCHIVE` (paths to unpack), `STRIP`, `KEEP` (old releases kept, 1 for these).
- Env files are single-quoted `KEY='value'` lines with LF endings (bash and systemd read them the
  same way). Multi-line keys (PEM) are stored with literal `\n`; the code turns them back.
- Crons that Vercel ran are systemd timers: `litch-web-cron-{sweep,backup,digest,reminders,outbox}.timer`
  and `mgt-web-cron-weekly-attending.timer`. They call 127.0.0.1 with `CRON_SECRET`.
- Litch invoice PDFs: Playwright's ARM Chromium headless shell in `/srv/projects/litch-web/.cache/ms-playwright`.
- Apps read the client IP from `cf-connecting-ip` and the country from `cf-ipcountry`.
- DNS: all four zones are on Cloudflare (wdc account). Apex redirects to www (308 redirect rule).
  Mail records stay DNS only and point at the cPanel servers.
- Deploy now: `sudo systemctl start frontend-autodeploy@<user>`. Logs: `journalctl -u frontend-autodeploy@<user>`.
