# guest-radius

Wi-Fi accounts for guests of a WPA3-Enterprise network.

It is two containers. `guest-radius` is an HTTP API that issues accounts and keeps them. `guest-radius/freeradius` is FreeRADIUS, set up to ask that API about every device that wants to join. The access points talk to FreeRADIUS, and whatever hands accounts to guests (a chat bot, a web page) talks to the API.

```text
guest's phone ── access point ──RADIUS──▶ freeradius ──HTTP──▶ guest-radius ◀──HTTP── your bot
```

An account is a username and a password with a device limit. It lasts until it is revoked.

- A device counts once it has joined with the right password, and is known by its MAC address. Further devices are turned away once the limit is reached.
- Revoking an account keeps its devices from joining again. A device that is connected stays until it reconnects.

## API

There is no authentication: keep the API on a network that only FreeRADIUS and your bot can reach.

| Request                      | Answer                                                 |
| ---------------------------- | ------------------------------------------------------ |
| `POST /accounts`             | `201` and the new account                              |
| `GET /accounts`              | Every account                                          |
| `DELETE /accounts/:username` | `204`, or `404` when there is no such account          |
| `GET /healthz`               | `ok`                                                   |

`POST /accounts` takes a note and a device limit:

```json
{ "note": "asked for by alice", "deviceLimit": 1 }
```

An account looks like this:

```json
{
  "username": "k7m2xq9d",
  "password": "h4wtp8c3nq6z",
  "note": "asked for by alice",
  "deviceLimit": 1,
  "createdAt": "2026-12-10T03:00:00Z",
  "devices": ["aabbcc001122"]
}
```

FreeRADIUS uses two more routes, through `rlm_rest`:

| Request                          | Answer                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------- |
| `GET /radius/:username/:device`  | The password to check, `404` for no such account, `403` for a device over the limit |
| `POST /radius/:username/:device` | `204`. Sent once the password was right, which is what makes the device count     |

## Run

```yaml
services:
  guest-radius:
    image: ghcr.io/fa0311/guest-radius:latest
    restart: unless-stopped
    volumes:
      - data:/app/data

  freeradius:
    image: ghcr.io/fa0311/guest-radius/freeradius:latest
    restart: unless-stopped
    ports:
      - "1812:1812/udp"
    environment:
      RADIUS_SECRET: the-secret-you-give-the-access-points
    volumes:
      - ./certs:/certs:ro

volumes:
  data:
```

| Variable           | Container  | Meaning                                                               |
| ------------------ | ---------- | --------------------------------------------------------------------- |
| `PORT`             | API        | Port to listen on. Default `8080`                                     |
| `ACCOUNTS_PATH`    | API        | The JSON file the accounts are kept in. Default `data/accounts.json`  |
| `RADIUS_SECRET`    | FreeRADIUS | The shared secret of the access points                                |
| `GUEST_RADIUS_URL` | FreeRADIUS | Base URL of the API. Default `http://guest-radius:8080`               |

### Certificate

FreeRADIUS needs `/certs/certificate.crt` (with its chain) and `/certs/privatekey.key`. Use a certificate of a public CA such as Let's Encrypt, for a domain you own: a phone can then check it against the certificates it already trusts. The domain does not have to resolve to anything.

The certificate is read at start. When the file is replaced, the server stops within the hour, so give the container a restart policy and it comes back with the renewed certificate.

### Access points

Add a RADIUS server with the address of the host, port `1812` and `RADIUS_SECRET`, and set the Wi-Fi to WPA3-Enterprise with it. Any address may ask, as long as it knows the secret.

## What a guest does

Join the Wi-Fi with the username and the password. PEAP with MSCHAPv2 and TTLS with PAP both work.

- **iPhone**: enter the username and the password, then trust the certificate that is shown.
- **Android**: choose **Use system certificates** for the CA certificate, and enter the domain of the certificate as **Domain**.

## Development

```bash
pnpm install
pnpm dev
pnpm test
```

Add `-X` to the command of the FreeRADIUS container to see every request in full.
