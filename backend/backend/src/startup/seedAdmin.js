const bcrypt = require('bcrypt');
const pool = require('../config/db');
const env = require('../config/env');

async function seedAdmin() {
  const { name, email, password } = env.admin;
  if (!name && !email && !password) {
    console.log('Administrador inicial omitido: configura ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD en .env');
    return;
  }
  if (!name || !email || !password) {
    throw new Error('Para crear el administrador inicial se requieren ADMIN_NAME, ADMIN_EMAIL y ADMIN_PASSWORD');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const [existing] = await pool.execute(
    'SELECT id_admin FROM administrador WHERE email = ? LIMIT 1',
    [normalizedEmail]
  );
  if (existing.length) {
    console.log('Administrador inicial omitido: ya existe una cuenta con ese correo');
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.execute(
    'INSERT INTO administrador (nombre, email, hash_contrasena) VALUES (?, ?, ?)',
    [name.trim(), normalizedEmail, hash]
  );
  console.log(`Administrador inicial creado: ${normalizedEmail}`);
}

module.exports = seedAdmin;
