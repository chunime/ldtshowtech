const express = require('express');
const path = require('path');
const session = require('express-session');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const app = express();

// View Engine
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Session Setup
app.use(session({
    secret: process.env.SESSION_SECRET || 'trioav_clone_secret_key_123',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } // 1 day
}));

// Global variable for view
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

const db = require('./db/database');
// Global settings middleware
app.use((req, res, next) => {
    db.all(`SELECT * FROM settings`, (err, settings) => {
        const config = {};
        if (settings) {
            settings.forEach(s => { config[s.setting_key] = s.setting_value; });
        }
        res.locals.config = config;
        next();
    });
});

// Routes
const indexRoutes = require('./routes/index');
const adminRoutes = require('./routes/admin');

app.use('/', indexRoutes);
app.use('/ldt-panel', adminRoutes);

// 404 Error Handling
app.use((req, res) => {
    res.status(404).render('404', { title: 'Không tìm thấy trang (404)', path: req.path });
});

// 500 Global Error Handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('500', { title: 'Lỗi máy chủ (500)', path: req.path });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
