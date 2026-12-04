const app = require('./src/app');
const env = require('./src/config/env');
const pool = require('./src/config/db');
const seedAdmin = require('./src/startup/seedAdmin');

async function start() {
  try {
    await pool.query('SELECT 1');
    await seedAdmin();
    const server = app.listen(env.port, () => {
      console.log(`bike_store API escuchando en http://localhost:${env.port}`);
    });

    const shutdown = (signal) => {
      console.log(`${signal}: cerrando la API`);
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error(`No se pudo iniciar la API: ${error.code || error.message}`);
    await pool.end();
    process.exit(1);
  }
}

start();
