import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { stdin, stdout } from "node:process";

import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";
import { z } from "zod";

nextEnv.loadEnvConfig(process.cwd(), true);
const env = process.env;
class SetupError extends Error {}
function ensure(ok, message) {
  if (!ok) throw new SetupError(message);
}

// Neither prompt is echoed or retained in readline history.
async function prompt(label) {
  const sink = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  const rl = createInterface({ input: stdin, output: sink, terminal: true, historySize: 0 });
  const controller = new AbortController();
  rl.once("SIGINT", () => controller.abort());
  stdout.write(label);
  try {
    return await rl.question("", { signal: controller.signal });
  } finally {
    rl.close();
    stdout.write("\n");
  }
}

// Optional registration for a fresh installation. Only the owner SQL migration can elevate an existing member.
async function main() {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  ensure(key && env.NEXT_PUBLIC_SUPABASE_URL, "Configure the Supabase server key and project URL.");
  ensure(stdin.isTTY && stdout.isTTY, "Run in an interactive terminal.");
  const api = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
  ensure(api.protocol === "https:" && api.hostname.endsWith(".supabase.co"), "Check Supabase project URL.");
  const email = z.email().parse((await prompt("Email (hidden): ")).trim().toLowerCase());
  ensure((await prompt("Repeat email (hidden): ")).trim().toLowerCase() === email, "Emails differ.");
  const password = await prompt("New website password (hidden): ");
  ensure(
    password.length >= 12 &&
      Buffer.byteLength(password) <= 72 &&
      password === (await prompt("Repeat password (hidden): ")),
    "Enter matching passwords of 12 characters or more, up to 72 bytes.",
  );
  const { error } = await createClient(api.origin, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  }).auth.admin.createUser({ email, password, email_confirm: false });
  ensure(!error, "Registration unsuccessful. Existing accounts are unchanged.");
  console.log(
    "Account registered. Use Resend on /account to confirm the email. An existing owner must then assign access through Administrators. For the first owner see STORE_SETUP.md.",
  );
}
main().catch((e) => {
  console.error(
    e instanceof SetupError ? e.message : "Registration failed. Check the project configuration and email.",
  );
  process.exitCode = 1;
});
