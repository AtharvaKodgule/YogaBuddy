'use strict';
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:              process.env.DB_HOST     || 'localhost',
  port:              parseInt(process.env.DB_PORT || '3306', 10),
  user:              process.env.DB_USER     || 'root',
  password:          process.env.DB_PASSWORD || 'Ak@758822',
  database:          process.env.DB_NAME     || 'yogabuddy',
  charset:           'utf8mb4',
  connectionLimit:   parseInt(process.env.DB_POOL_SIZE || '10', 10),
  waitForConnections: true,
  queueLimit:        0,
  // Return DATE columns as 'YYYY-MM-DD' strings, not Date objects
  dateStrings:       ['DATE'],
  timezone:          'Z',
});

module.exports = pool;
