// A value ends at the next `;`, so the characters the format gives a meaning are escaped.
const escaped = (value: string) => value.replace(/[\\;,":]/g, (character) => `\\${character}`);

// What a phone reads from a QR code to join a Wi-Fi that asks for a username and a password. `T:WPA2-EAP` is
// the only name the format has for such a Wi-Fi, WPA3-Enterprise included, and PEAP with MSCHAPv2 is what
// FreeRADIUS is set up for. The format has no field for the domain of the certificate.
export const toWifiUri = ({ ssid, username, password }: { ssid: string; username: string; password: string }) =>
  `WIFI:T:WPA2-EAP;S:${escaped(ssid)};E:PEAP;PH2:MSCHAPV2;I:${escaped(username)};P:${escaped(password)};;`;
