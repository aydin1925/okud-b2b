// PM2 süreç tanımı — canlıda uygulamayı bu dosya üzerinden çalıştır.
//
//   pm2 start ecosystem.config.js --env production
//   pm2 save && pm2 startup      (sunucu yeniden başlayınca kendi kalksın)
//   pm2 logs filoskope
//
// Neden PM2: server.js, yakalanmamış bir hatada süreci bilerek düşürüyor
// (process.exit(1)). Onu geri kaldıracak bir yönetici yoksa site kapalı kalır.

module.exports = {
  apps: [
    {
      name: 'filoskope',
      script: 'server.js',
      cwd: __dirname,

      // ---------------------------------------------------------------
      // TEK INSTANCE — cluster'a geçme.
      //
      // jobs/documentExpiryJob.js her süreçte ayrı bir node-cron zamanlayıcı
      // kurar. 4 instance = gece 03:00'te 4 kez tarama = her kullanıcıya
      // 4 kopya bildirim. Yatay ölçeklemek gerekirse cron'u uygulamadan
      // çıkarıp ayrı bir worker'a (veya sistem cron'una + scripts/run-scan.js)
      // taşımak gerekir; önce o yapılmadan instances artırılmamalı.
      // ---------------------------------------------------------------
      instances: 1,
      exec_mode: 'fork',

      autorestart: true,
      watch: false,                 // canlıda dosya izleme yok
      max_memory_restart: '400M',   // sızıntı olursa süreç kontrollü yenilensin
      min_uptime: '20s',            // bundan önce ölürse "başarısız başlangıç" say
      max_restarts: 10,             // ardışık çökmede sonsuz döngüye girme
      restart_delay: 3000,

      // Loglar: pm2-logrotate kurulu olmalı, yoksa disk dolar.
      //   pm2 install pm2-logrotate
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      merge_logs: true,
      time: true,                   // her satıra zaman damgası

      env: {
        NODE_ENV: 'development',
        TZ: 'Europe/Istanbul',
      },
      env_production: {
        NODE_ENV: 'production',
        TZ: 'Europe/Istanbul',
        // Diğer tüm değişkenler .env'den okunuyor (dotenv).
        // Sırları BURAYA yazma — bu dosya git'te.
      },
    },
  ],
};
