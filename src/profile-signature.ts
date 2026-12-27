import { spawn } from "node:child_process";
import { once } from "node:events";
import { buffer, text } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";

// Signs a profile with a certificate an iPhone already trusts, so that the iPhone shows who the profile is
// from as verified. `certificate` is a file with the certificate and the ones above it, and both files are
// read each time, since the certificate is renewed while the API runs.
export const createProfileSigner =
  ({ certificate, key }: { certificate: string; key: string }) =>
  async (profile: string) => {
    const openssl = spawn(
      "openssl",
      // `-certfile` puts the certificates above ours into the signature, and `-nodetach` the profile itself.
      ["smime", "-sign", "-signer", certificate, "-inkey", key, "-certfile", certificate, "-nodetach", "-outform", "der"],
      { stdio: ["pipe", "pipe", "pipe"] },
    );
    // openssl that gives up stops reading the profile, and that would be heard of before what it complains
    // of. So the profile it did not take is kept as the cause, and the complaint is what is said.
    const [[code], signed, complaints, untaken] = await Promise.all([
      once(openssl, "close"),
      buffer(openssl.stdout),
      text(openssl.stderr),
      pipeline([profile], openssl.stdin).then(
        () => undefined,
        (error: unknown) => error,
      ),
    ]);
    if (code !== 0 || untaken !== undefined) {
      throw new Error(`openssl could not sign the profile: ${complaints}`, { cause: untaken });
    }
    return signed;
  };
