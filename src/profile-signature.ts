import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// Signs a profile with a certificate an iPhone already trusts, so that the iPhone shows who the profile is
// from as verified. `certificate` is a file with the certificate and the ones above it, and both files are
// read each time, since the certificate is renewed while the API runs.
export const createProfileSigner =
  ({ certificate, key }: { certificate: string; key: string }) =>
  async (profile: string) => {
    const openssl = run(
      "openssl",
      // `-certfile` puts the certificates above ours into the signature, and `-nodetach` the profile itself.
      ["smime", "-sign", "-signer", certificate, "-inkey", key, "-certfile", certificate, "-nodetach", "-outform", "der"],
      { encoding: "buffer" },
    );
    // openssl may be gone before it has read the profile. Why is in what it fails with below, not in this.
    openssl.child.stdin?.on("error", () => {}).end(profile);
    return (await openssl).stdout;
  };
