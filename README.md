# guest-radius

Wi-Fi accounts for guests of a WPA3-Enterprise network, with a log of who was connected when.

It is two containers. `guest-radius` is an HTTP API that issues accounts and keeps them. `guest-radius/freeradius` is FreeRADIUS, set up to ask that API about every device that wants to join. The access points talk to FreeRADIUS, and whatever hands accounts to guests (a chat bot, a web page) talks to the API.

```text
guest's phone ── access point ──RADIUS──▶ freeradius ──HTTP──▶ guest-radius ◀──HTTP── your bot
```

An account belongs to a username, which you choose, and lasts until it is revoked. Each device of the account has a password of its own:

- Issuing gives the account a pending password. The first new device that joins with it takes it, and is known by its MAC address from then on.
- A device that has joined gets in with its own password only. A new device needs a new pending password.
- There is one pending password at a time: issuing again answers the one that is still waiting.
- A pending password no device has joined with for `PENDING_LIFETIME` is gone: no device joins with it, and issuing again gives a new one. A device that has joined keeps its password.
- Revoking an account keeps its devices from joining again. A device that is connected stays until it reconnects.

A username is matched in lowercase, because a phone likes to capitalise what a guest types.

## API

There is no authentication: keep the API on a network that only FreeRADIUS and your bot can reach.

| Request                      | Answer                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `PUT /accounts/:username`    | The account. `201` with a new pending password, `200` when one was still waiting |
| `GET /accounts`              | Every account by username                                                       |
| `DELETE /accounts/:username` | `204`, or `404` when there is no such account                                   |
| `POST /accounts/:username/invitation` | What a phone joins by with the pending password. See [Invitations](#invitations) |
| `GET /events`                | The [history](#history) as it is written, as server-sent events                 |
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

## Invitations

A guest can type the username and the password, or let the phone read them. `POST /accounts/:username/invitation` answers both ways to do that for the pending password, `404` when there is no such account and `409` when no password waits for a device:

```json
{
  "wifi": "WIFI:T:WPA2-EAP;S:guest;E:PEAP;PH2:MSCHAPV2;I:alice;P:k7m2xq9dw3pt;;",
  "profile": {
    "url": "https://profiles.example.com/profiles/Zm9vYmFyYmF6cXV4.mobileconfig",
    "expiresAt": "2026-12-11T09:30:00Z"
  }
}
```

- `wifi` is for a QR code. A phone that reads QR codes of a Wi-Fi with a username joins from it. Few do, and the format has no place for the domain of the certificate.
- An iPhone reads no such QR code. `profile.url` is a configuration profile, which sets up the Wi-Fi and trusts the certificate once the guest installs it. Show the link, or a QR code of it: the iPhone has to open it in Safari.

The profiles are the one thing a phone fetches before it is on the Wi-Fi, so they are served on a port of their own, `PROFILE_PORT`, which has nothing of the accounts API. Put that port, and only that port, behind a reverse proxy with HTTPS, and set `PROFILE_URL` to where the internet reaches it. A link works for 30 minutes and until the API restarts, and each invitation makes a new one.

An iPhone says a profile is not signed unless `PROFILE_CERTIFICATE` and `PROFILE_KEY` are set: the files of a certificate an iPhone trusts and of its private key, with the certificates above it in the same file. The certificate FreeRADIUS is given does.

## History

The log of the container gets a line for everything that happens, so whatever collects the logs of your containers keeps the record of whose an account was, and which device had which address at what time. guest-radius keeps no file of it. Passwords are not in it.

```json
{"at":"2026-12-10T17:08:26Z","event":"issued","username":"alice","note":"123456789012345678"}
{"at":"2026-12-10T17:09:59Z","event":"joined","username":"alice","device":"b608f21926f7","first":true}
{"at":"2026-12-10T17:10:02Z","event":"session","status":"Start","session":"4D2F1A0B","username":"alice","device":"b608f21926f7","address":"192.168.3.20"}
{"at":"2026-12-10T19:30:11Z","event":"session","status":"Stop","session":"4D2F1A0B","username":"alice","device":"b608f21926f7","address":"192.168.3.20","seconds":8409,"sentBytes":1200000,"receivedBytes":58000000}
{"at":"2026-12-11T09:00:00Z","event":"revoked","username":"alice"}
```

| Event     | Written when                                                                  |
| --------- | ----------------------------------------------------------------------------- |
| `issued`  | An account gets a new pending password                                        |
| `joined`  | A device gets in with the right password, every time. `first` when the device is new to the account |
| `session` | An access point reports that a connection started, goes on (`Interim-Update`) or stopped |
| `revoked` | An account is revoked                                                         |

`session` lines need RADIUS accounting to be turned on at the access points. `address` is there once the access point knows it.

`GET /events` sends each line the moment it is written, as the data of a server-sent event with `at` as its ID, so a bot can say that a new device joined without asking over and over. Send `Last-Event-ID` with the ID you last got, as `EventSource` does by itself when it reconnects, and the lines written since come first: of the last 1000, and of none from before the API restarted.

## Run

```yaml
services:
  guest-radius:
    image: ghcr.io/fa0311/guest-radius:latest
    restart: unless-stopped
    environment:
      PENDING_LIFETIME: PT1H
      WIFI_SSID: the-name-of-the-wifi
      WIFI_DOMAIN: wifi.example.com
      PROFILE_URL: https://profiles.example.com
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
| `WIFI_SSID`        | API        | The name of the Wi-Fi. Required                                      |
| `WIFI_DOMAIN`      | API        | The domain of the certificate of FreeRADIUS. Required                |
| `PENDING_LIFETIME` | API        | How long a pending password waits for a device, as an ISO 8601 duration of hours and below: `PT1H`. Required |
| `PROFILE_URL`      | API        | Where the internet reaches `PROFILE_PORT`. Required                  |
| `PROFILE_PORT`     | API        | Port the profiles are served on. Default `8081`                      |
| `PROFILE_CERTIFICATE` | API     | Optional. The certificate that signs the profiles, with its chain    |
| `PROFILE_KEY`      | API        | The private key of that certificate, set together with it            |
| `RADIUS_SECRET`    | FreeRADIUS | The shared secret of the access points                               |
| `GUEST_RADIUS_URL` | FreeRADIUS | Base URL of the API. Default `http://guest-radius:8080`              |

### Certificate

FreeRADIUS needs `/certs/certificate.crt` (with its chain) and `/certs/privatekey.key`. Use a certificate of a public CA such as Let's Encrypt, for a domain you own: a phone can then check it against the certificates it already trusts. The domain does not have to resolve to anything.

The certificate is read at start. When the file is replaced, the server stops within the hour, so give the container a restart policy and it comes back with the renewed certificate.

### Access points

Add a RADIUS server with the address of the host and `RADIUS_SECRET`, port `1812` for authentication and `1813` for accounting, and set the Wi-Fi to WPA3-Enterprise with it. Any address may ask, as long as it knows the secret.

## What a guest does

Join the Wi-Fi with the username and the password. PEAP with MSCHAPv2 and TTLS with PAP both work.

- **iPhone**: enter the username and the password, then trust the certificate that is shown. Or install the profile of an [invitation](#invitations).
- **Android**: choose **Use system certificates** for the CA certificate, and enter the domain of the certificate as **Domain**.

## Development

```bash
pnpm install
pnpm dev
pnpm test
```

Add `-X` to the command of the FreeRADIUS container to see every request in full.
