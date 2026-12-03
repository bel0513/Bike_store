
const { pbkdf2Sync, randomBytes } = require("node:crypto");

function leerPasswordOculta() {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    let password = "";

    process.stdout.write("Escribe la nueva contraseña: ");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    stdin.on("data", function tecla(ch) {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", tecla);
        process.stdout.write("\n");
        resolve(password);
      } else if (ch === "\u0003") {
        process.exit();
      } else if (ch === "\u007f" || ch === "\b") {
        password = password.slice(0, -1);
      } else {
        password += ch;
      }
    });
  });
}

(async () => {
  const password = await leerPasswordOculta();
  const salt = randomBytes(16).toString("base64");
  const hash = pbkdf2Sync(password, Buffer.from(salt, "base64"), 100000, 32, "sha256").toString("base64");

  console.log("\nHash compatible con BikeGo:\n");
  console.log(`pbkdf2$100000$${salt}$${hash}`);
})();
