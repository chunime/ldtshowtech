const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Lỗi khi kết nối cơ sở dữ liệu SQLite:', err.message);
    } else {
        console.log('Đã kết nối tới SQLite cơ sở dữ liệu.');
    }
});

module.exports = db;
