// Nombre del proceso y puerto vienen del pipeline (deploy-api.yml exporta
// PM2_SERVICE y PORT) para poder tener varias instancias en el mismo servidor,
// p. ej. develop (api-hvc-kapital:3200) y testing (api-hvc-kapital-test:3201).
// Sin esas variables se usan los valores de siempre.
const name = process.env.PM2_SERVICE || "api-hvc-kapital";
const port = Number(process.env.PORT) || 3200;

module.exports = {
  apps: [
    {
      name,
      script: "dist/src/main.js",
      cwd: "./",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        PORT: port,
        // Fuerza UTC sin depender de la configuración regional del servidor
        // (relevante al desplegar en AWS, que puede no estar en hora local).
        TZ: "UTC"
      },
      env_development: {
        NODE_ENV: "development"
      },
      env_testing: {
        NODE_ENV: "testing"
      },
      env_production: {
        NODE_ENV: "production"
      }
    }
  ]
};
