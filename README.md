# guest-radius

Wi-Fi accounts for guests of a WPA3-Enterprise network, with a record of who was connected when.

It is two containers. `guest-radius` is an HTTP API that issues accounts and keeps them. `guest-radius/freeradius` is FreeRADIUS, set up to ask that API about every device that wants to join. The access points talk to FreeRADIUS, and whatever hands accounts to guests (a chat bot, a web page) talks to the API.

```text
guest's phone ── access point ──RADIUS──▶ freeradius ──HTTP──▶ guest-radius ◀──HTTP── your bot
```

An account belongs to a username, which you choose, and lasts until it is revoked. Each device of the account has a password of its own:

- Issuing gives the account a pending password. The first new device that joins with it takes it, and is known by its MAC address from then on.
- A device that has joined gets in with its own password only. A new device needs a new pending password.
- There is one pending password at a time: issuing again answers the one that is still waiting.
- Revoking an account keeps its devices from joining again. A device that is connected stays until it reconnects.

A username is matched in lowercase, because a phone likes to capitalise what a guest types.

## API

There is no authentication: keep the API on a network that only FreeRADIUS and your bot can reach.

| Request                      | Answer                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `PUT /accounts/:username`    | The account. `201` with a new pending password, `200` when one was still waiting |
| `GET /accounts`              | Every account by username                                                       |
| `DELETE /accounts/:username` | `204`, or `404` when there is no such account                                   |
| `GET /healthz`               | `ok`                                                                            |

`PUT /accounts/:username` takes a note, which is yours to use: `{ "note": "123456789012345678" }`.

An account looks like this, and `GET /accounts` answers what `ACCOUNTS_PATH` holds:

```json
{
  "alice": {
    "note": "123456789012345678",
    "pending": { "password": "k7m2xq9dw3pt", "createdAt": "2026-12-11T09:00:00Z" },
    "devices": [
      {
        "device": "b608f21926f7",
        "password": "h4wtp8c3nq6z",
        "createdAt": "2026-12-10T17:08:26Z",
        "joinedAt": "2026-12-10T17:09:59Z"
      }
    ]
  }
}
```

FreeRADIUS uses three more routes, through `rlm_rest`:

| Request                          | Answer                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /radius/:username/:device`  | The password to check, `404` for no such account, `403` when no password waits for a new device |
| `POST /radius/:username/:device` | `204`. Sent once the password was right                                                        |
| `POST /radius/accounting`        | `204`. What an access point reports about a connection                                         |

## History

`HISTORY_PATH` gets a line for everything that happens, and nothing is ever taken out of it. It still tells whose an account was after the account is revoked, and which device had which address at what time. Passwords are not in it.

```json
{"at":"2026-12-10T17:08:26Z","event":"issued","username":"alice","note":"123456789012345678"}
{"at":"2026-12-10T17:09:59Z","event":"joined","username":"alice","device":"b608f21926f7"}
{"at":"2026-12-10T17:10:02Z","event":"session","status":"Start","session":"4D2F1A0B","username":"alice","device":"b608f21926f7","address":"192.168.3.20"}
{"at":"2026-12-10T19:30:11Z","event":"session","status":"Stop","session":"4D2F1A0B","username":"alice","device":"b608f21926f7","address":"192.168.3.20","seconds":8409,"sentBytes":1200000,"receivedBytes":58000000}
{"at":"2026-12-11T09:00:00Z","event":"revoked","username":"alice"}
```

| Event     | Written when                                                                  |
| --------- | ----------------------------------------------------------------------------- |
| `issued`  | An account gets a new pending password                                        |
| `joined`  | A device gets in with the right password, every time                          |
| `session` | An access point reports that a connection started, goes on (`Interim-Update`) or stopped |
| `revoked` | An account is revoked                                                         |

`session` lines need RADIUS accounting to be turned on at the access points. `address` is there once the access point knows it.

## Run

```yaml
services:
  guest-radius:
    image: ghcr.io/fa0311/guest-radius:latest
    restart: unless-stopped
    volumes:
      - ./data:/app/data

  freeradius:
    image: ghcr.io/fa0311/guest-radius/freeradius:latest
    restart: unless-stopped
    ports:
      - "1812:1812/udp"
      - "1813:1813/udp"
    environment:
      RADIUS_SECRET: the-secret-you-give-the-access-points
    volumes:
      - ./certs:/certs:ro
```

| Variable           | Container  | Meaning                                                              |
| ------------------ | ---------- | -------------------------------------------------------------------- |
| `PORT`             | API        | Port to listen on. Default `8080`                                    |
| `ACCOUNTS_PATH`    | API        | The JSON file the accounts are kept in. Default `data/accounts.json` |
| `HISTORY_PATH`     | API        | The file the history is added to. Default `data/history.jsonl`       |
| `RADIUS_SECRET`    | FreeRADIUS | The shared secret of the access points                               |
| `GUEST_RADIUS_URL` | FreeRADIUS | Base URL of the API. Default `http://guest-radius:8080`              |

### Certificate

FreeRADIUS needs `/certs/certificate.crt` (with its chain) and `/certs/privatekey.key`. Use a certificate of a public CA such as Let's Encrypt, for a domain you own: a phone can then check it against the certificates it already trusts. The domain does not have to resolve to anything.

The certificate is read at start. When the file is replaced, the server stops within the hour, so give the container a restart policy and it comes back with the renewed certificate.

### Access points

Add a RADIUS server with the address of the host and `RADIUS_SECRET`, port `1812` for authentication and `1813` for accounting, and set the Wi-Fi to WPA3-Enterprise with it. Any address may ask, as long as it knows the secret.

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
