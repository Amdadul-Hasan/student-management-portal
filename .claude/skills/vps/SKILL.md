---
name: vps
description: How to connect to and work on the eduwise VPS (SSH alias "eduwise"). Use whenever the user asks to do anything on the VPS or server - SSH, deploy, run commands, check services, pm2, nginx, Docker, logs, firewall, DNS or the mail server on it.
---

# VPS

TRIGGER: read this file before acting whenever the task is about working on the VPS: the user says VPS,
server, SSH, remote, deploy, production/prod host, Hostinger, `eduwise`, or names the IP or
`eduwisebd.com` as a host; or the work touches pm2, nginx, Docker containers, ufw / fail2ban, TLS certs,
DNS records or the mail server on the box.

SKIP for purely local work: editing app code, running the dev server, local builds, tests, git operations
that don't push to the server.

## Connecting

```bash
ssh eduwise
```

- Alias: `eduwise` (defined in `~/.ssh/config`)
- Host: `187.127.118.180` (Hostinger, Ubuntu 24.04 LTS)
- User: `root`
- Port: 22. Protected by ufw and a fail2ban `sshd` jail (5 failed tries = 1 h ban), so don't retry a
  failing login in a loop.
- Hostname on the box: `mail.eduwisebd.com`. Timezone `Asia/Dhaka`.

### Copying files

```bash
scp <local> eduwise:<remote>
rsync -avz <local>/ eduwise:/var/www/projects/eduwise/
```

## What runs on it

- A self-hosted mail server (poste.io in Docker) for `eduwisebd.com`.
- Some Node services managed by pm2 (`pm2 ls` to see them).
- Host nginx owns `:80`/`:443`.

Docker publishes its ports by writing its own iptables rules, so ufw is not the control point for
container ports: a `ufw deny` will not close them.

This is a production box. Confirm with the user before restarting services, changing config or deploying.
