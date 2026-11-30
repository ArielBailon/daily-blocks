// Prints an APP_PASSWORD_HASH value. The password is read from stdin, so it
// never lands in the shell history: `npm run auth:hash`, type it, press Enter.
import { createInterface } from "node:readline";
import { hashPassword } from "../src/lib/auth/password";

const rl = createInterface({ input: process.stdin, output: process.stderr });

rl.question("Contraseña: ", async (password) => {
  rl.close();
  if (password.length === 0) {
    console.error("La contraseña no puede estar vacía.");
    process.exit(1);
  }
  console.log(await hashPassword(password));
});
