import { randomBytes, scryptSync } from "node:crypto";
import { stdin, stdout } from "node:process";

/**
 * Produit ADMIN_PASSWORD_HASH (sel:hash scrypt) sans l'afficher dans l'historique
 * du shell. À coller dans .env.local et dans les variables Vercel.
 *
 *   node scripts/hash-admin-password.mjs
 */

if (!stdin.isTTY) {
  console.error("Lancez ce script dans un terminal : node scripts/hash-admin-password.mjs");
  process.exit(1);
}

const password = await ask("Mot de passe admin (12 caractères minimum) : ");
if (password.length < 12) {
  console.error("Utilisez au moins 12 caractères.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);
stdout.write(`${salt.toString("hex")}:${hash.toString("hex")}\n`);

function ask(prompt) {
  return new Promise((resolve) => {
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    let value = "";
    const onData = (chunk) => {
      const text = chunk.toString("utf8");
      if (text === "\u0003") {
        stdout.write("\n");
        process.exit(1);
      }
      if (text === "\r" || text === "\n" || text === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
        return;
      }
      if (text === "\u007f") {
        value = value.slice(0, -1);
        return;
      }
      value += text;
    };
    stdin.on("data", onData);
  });
}
