const DEPLOY_PATH = "/www/wwwroot/Certify";
const APP_NAME = "Sertifikat";
const APP_PORT = 3000;
const LOG_NAME = "Certify";
const NODE_BIN = "/www/server/nvm/versions/node/v24.21.0/bin/node";

module.exports = {
  apps: [
    {
      name: APP_NAME,
      cwd: DEPLOY_PATH,
      script: DEPLOY_PATH + "/node_modules/next/dist/bin/next",
      args: `start -p ${APP_PORT} --keepAliveTimeout 65000`,
      interpreter: NODE_BIN,
      instances: 2,
      exec_mode: "cluster",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      error_file: `/www/wwwlogs/${LOG_NAME}-error.log`,
      out_file: `/www/wwwlogs/${LOG_NAME}-out.log`,
      env: {
        NODE_ENV: "production",
        PORT: APP_PORT,
      },
    },
  ],
};




