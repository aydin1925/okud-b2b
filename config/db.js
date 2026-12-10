const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    // Port'u env'den al — hosting MySQL'i 3306 dışında verebilir.
    // (scripts/migrate.js zaten DB_PORT okuyor; burada okumamak
    //  "migration geçti ama uygulama bağlanmıyor" durumunu doğuruyordu.)
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    dateStrings: true,
    timezone: '+03:00',
});

module.exports = pool;