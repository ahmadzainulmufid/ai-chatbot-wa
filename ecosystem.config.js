module.exports = {
  apps: [{
    name: 'rara',
    cwd: __dirname,
    script: './index.js',
    instances: 1,
    exec_mode: 'fork',
    autorestart: true,
    watch: false, // Folder sesi Chrome terus berubah; jangan restart karena perubahan itu.
    restart_delay: 10000,
    min_uptime: '60s',
    max_restarts: 10,
    kill_timeout: 15000, // Lebih panjang daripada batas penutupan browser (10 detik).
    time: true,
    env: { NODE_ENV: 'production' },
  }],
};
