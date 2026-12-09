const DEPLOY_PATH = "/www/wwwroot/Certify";
const NODE_BIN = "/www/server/nvm/versions/node/v24.21.0/bin/node";

module.exports = {
  apps: [
    {
      name: "Sertifikat",
      cwd: DEPLOY_PATH,
      script: DEPLOY_PATH + "/node_modules/next/dist/bin/next",
      args: "start -p 3000 --keepAliveTimeout 65000",
      interpreter: NODE_BIN,
      instances: 2,
      exec_mode: "cluster",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      error_file: "/www/wwwlogs/Certify-error.log",
      out_file: "/www/wwwlogs/Certify-out.log",
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};




