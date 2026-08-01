const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../db/database');
const { isAuthenticated } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

// Login Page
router.get('/login', (req, res) => {
    if (req.session.user) return res.redirect('/ldt-panel');
    res.render('admin/login', { error: null });
});

router.post('/login', (req, res) => {
    const { username, password } = req.body;

    db.get(`SELECT * FROM users WHERE username = ?`, [username], async (err, user) => {
        if (!user) {
            // Khởi tạo lần đầu nếu DB trống
            db.get(`SELECT COUNT(*) as count FROM users`, async (err, row) => {
                if (row && row.count === 0) {
                    const envUser = process.env.ADMIN_USERNAME;
                    const envPass = process.env.ADMIN_PASSWORD;
                    if (envUser && envPass && username === envUser && password === envPass) {
                        const hashed = await bcrypt.hash(password, 10);
                        db.run(`INSERT INTO users (username, password, role) VALUES (?, ?, ?)`, [username, hashed, 'admin'], function(err) {
                            if (err) return res.render('admin/login', { error: 'Lỗi khởi tạo tài khoản' });
                            req.session.user = { id: this.lastID, username: username, role: 'admin' };
                            return res.redirect('/ldt-panel');
                        });
                        return;
                    }
                }
                return res.render('admin/login', { error: 'Sai tài khoản hoặc mật khẩu' });
            });
            return;
        }

        const match = await bcrypt.compare(password, user.password);
        if (match) {
            req.session.user = { id: user.id, username: user.username, role: user.role };
            res.redirect('/ldt-panel');
        } else {
            res.render('admin/login', { error: 'Sai tài khoản hoặc mật khẩu' });
        }
    });
});

router.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/ldt-panel/login');
});

// Protect all /ldt-panel routes below
router.use(isAuthenticated);

// WYSIWYG Image Upload Route
router.post('/upload-image', upload.single('file'), (req, res) => {
    if (req.file) {
        res.json({ location: '/uploads/' + req.file.filename });
    } else {
        res.status(400).json({ error: 'Lỗi tải ảnh' });
    }
});

// Dashboard
router.get('/', (req, res) => {
    db.get(`SELECT COUNT(*) as count FROM services`, (err, services) => {
        db.get(`SELECT COUNT(*) as count FROM news`, (err, news) => {
            res.render('admin/dashboard', { 
                serviceCount: services.count, 
                newsCount: news.count,
                path: '/ldt-panel'
            });
        });
    });
});

// --- Categories Management ---
router.get('/categories', (req, res) => {
    db.all(`SELECT * FROM categories ORDER BY id ASC`, (err, categories) => {
        res.render('admin/categories', { categories: categories || [], path: '/ldt-panel/categories', success: req.query.success });
    });
});

router.post('/categories/add', (req, res) => {
    const { name } = req.body;
    db.run(`INSERT INTO categories (name) VALUES (?)`, [name], (err) => {
        res.redirect('/ldt-panel/categories?success=add');
    });
});

router.post('/categories/edit/:id', (req, res) => {
    const { name } = req.body;
    // Also update existing services that use this category name?
    // First get the old name
    db.get(`SELECT name FROM categories WHERE id = ?`, [req.params.id], (err, oldCat) => {
        if (oldCat && oldCat.name !== name) {
            db.run(`UPDATE services SET category = ? WHERE category = ?`, [name, oldCat.name], () => {
                db.run(`UPDATE categories SET name = ? WHERE id = ?`, [name, req.params.id], () => {
                    res.redirect('/ldt-panel/categories?success=edit');
                });
            });
        } else {
            res.redirect('/ldt-panel/categories?success=edit');
        }
    });
});

router.get('/categories/delete/:id', (req, res) => {
    db.run(`DELETE FROM categories WHERE id = ?`, [req.params.id], (err) => {
        res.redirect('/ldt-panel/categories?success=delete');
    });
});

// --- Services Management ---
router.get('/services', (req, res) => {
    db.all(`SELECT * FROM services ORDER BY id DESC`, (err, services) => {
        res.render('admin/services', { services: services, path: '/ldt-panel/services' });
    });
});

router.get('/services/add', (req, res) => {
    db.all(`SELECT * FROM categories ORDER BY id ASC`, (err, categories) => {
        res.render('admin/service-add', { categories: categories || [], path: '/ldt-panel/services' });
    });
});

router.post('/services/add', upload.single('image'), (req, res) => {
    const { title, category, description, content, is_featured } = req.body;
    const image = req.file ? '/uploads/' + req.file.filename : '';
    const featured = is_featured ? 1 : 0;
    
    db.run(`INSERT INTO services (title, category, description, content, image, is_featured) VALUES (?, ?, ?, ?, ?, ?)`,
        [title, category, description, content, image, featured],
        (err) => {
            res.redirect('/ldt-panel/services');
        }
    );
});

router.get('/services/edit/:id', (req, res) => {
    db.get(`SELECT * FROM services WHERE id = ?`, [req.params.id], (err, service) => {
        if (err || !service) return res.redirect('/ldt-panel/services');
        db.all(`SELECT * FROM categories ORDER BY id ASC`, (err, categories) => {
            res.render('admin/service-edit', { service: service, categories: categories || [], path: '/ldt-panel/services' });
        });
    });
});

router.post('/services/edit/:id', upload.single('image'), (req, res) => {
    const { title, category, description, content, is_featured } = req.body;
    const featured = is_featured ? 1 : 0;
    
    if (req.file) {
        const image = '/uploads/' + req.file.filename;
        db.run(`UPDATE services SET title = ?, category = ?, description = ?, content = ?, image = ?, is_featured = ? WHERE id = ?`,
            [title, category, description, content, image, featured, req.params.id],
            (err) => {
                res.redirect('/ldt-panel/services');
            }
        );
    } else {
        db.run(`UPDATE services SET title = ?, category = ?, description = ?, content = ?, is_featured = ? WHERE id = ?`,
            [title, category, description, content, featured, req.params.id],
            (err) => {
                res.redirect('/ldt-panel/services');
            }
        );
    }
});

router.get('/services/delete/:id', (req, res) => {
    db.run(`DELETE FROM services WHERE id = ?`, [req.params.id], (err) => {
        res.redirect('/ldt-panel/services');
    });
});

// --- News Management ---
router.get('/news', (req, res) => {
    db.all(`SELECT * FROM news ORDER BY id DESC`, (err, newsList) => {
        res.render('admin/news', { newsList: newsList, path: '/ldt-panel/news' });
    });
});

router.get('/news/add', (req, res) => {
    res.render('admin/news-add', { path: '/ldt-panel/news' });
});

router.post('/news/add', upload.single('image'), (req, res) => {
    const { title, summary, content, is_highlight } = req.body;
    const image = req.file ? '/uploads/' + req.file.filename : '';
    
    // Create simple slug
    const slug = title.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, '') + '-' + Date.now();
    const highlight = is_highlight ? 1 : 0;
    
    db.run(`INSERT INTO news (title, slug, summary, content, image, is_highlight) VALUES (?, ?, ?, ?, ?, ?)`,
        [title, slug, summary, content, image, highlight],
        (err) => {
            res.redirect('/ldt-panel/news');
        }
    );
});

router.get('/news/edit/:id', (req, res) => {
    db.get(`SELECT * FROM news WHERE id = ?`, [req.params.id], (err, news) => {
        if (err || !news) return res.redirect('/ldt-panel/news');
        res.render('admin/news-edit', { news: news, path: '/ldt-panel/news' });
    });
});

router.post('/news/edit/:id', upload.single('image'), (req, res) => {
    const { title, summary, content, is_highlight } = req.body;
    const highlight = is_highlight ? 1 : 0;
    
    if (req.file) {
        const image = '/uploads/' + req.file.filename;
        db.run(`UPDATE news SET title = ?, summary = ?, content = ?, image = ?, is_highlight = ? WHERE id = ?`,
            [title, summary, content, image, highlight, req.params.id],
            (err) => {
                res.redirect('/ldt-panel/news');
            }
        );
    } else {
        db.run(`UPDATE news SET title = ?, summary = ?, content = ?, is_highlight = ? WHERE id = ?`,
            [title, summary, content, highlight, req.params.id],
            (err) => {
                res.redirect('/ldt-panel/news');
            }
        );
    }
});

router.get('/news/delete/:id', (req, res) => {
    db.run(`DELETE FROM news WHERE id = ?`, [req.params.id], (err) => {
        res.redirect('/ldt-panel/news');
    });
});

// --- Settings Management ---
router.get('/settings', (req, res) => {
    db.all(`SELECT * FROM settings`, (err, settings) => {
        const config = {};
        if (settings) {
            settings.forEach(s => { config[s.setting_key] = s.setting_value; });
        }
        res.render('admin/settings', { config: config, path: '/ldt-panel/settings' });
    });
});

router.post('/settings', upload.single('hero_image'), (req, res) => {
    const { hero_title, hero_subtitle, about_title, about_description, about_video, phone_number, zalo_link, youtube_link, office_address, contact_email } = req.body;
    
    const updateSetting = (key, value) => {
        db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) 
                ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value`, [key, value]);
    };

    updateSetting('hero_title', hero_title);
    updateSetting('hero_subtitle', hero_subtitle);
    if(about_title) updateSetting('about_title', about_title);
    if(about_description) updateSetting('about_description', about_description);
    if(about_video) updateSetting('about_video', about_video);
    if(phone_number) updateSetting('phone_number', phone_number);
    if(zalo_link) updateSetting('zalo_link', zalo_link);
    if(youtube_link) updateSetting('youtube_link', youtube_link);
    if(office_address) updateSetting('office_address', office_address);
    if(contact_email) updateSetting('contact_email', contact_email);
    if(req.body.email_sender) updateSetting('email_sender', req.body.email_sender);
    if(req.body.email_password) updateSetting('email_password', req.body.email_password);
    if(req.body.email_receiver) updateSetting('email_receiver', req.body.email_receiver);

    if (req.file) {
        updateSetting('hero_image', '/uploads/' + req.file.filename);
    }

    res.redirect('/ldt-panel/settings');
});

// --- SEO - Marketing Management ---
router.get('/seo-marketing', (req, res) => {
    db.all(`SELECT * FROM settings`, (err, settings) => {
        const config = {};
        if (settings) {
            settings.forEach(s => { config[s.setting_key] = s.setting_value; });
        }
        res.render('admin/seo-marketing', { config: config, path: '/ldt-panel/seo-marketing', success: req.query.success });
    });
});

router.post('/seo-marketing', (req, res) => {
    const updateSetting = (key, value) => {
        db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) 
                ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value`, [key, value]);
    };

    if(req.body.seo_description !== undefined) updateSetting('seo_description', req.body.seo_description);
    if(req.body.seo_keywords !== undefined) updateSetting('seo_keywords', req.body.seo_keywords);
    if(req.body.google_ads_key !== undefined) updateSetting('google_ads_key', req.body.google_ads_key);
    if(req.body.facebook_link !== undefined) updateSetting('facebook_link', req.body.facebook_link);
    if(req.body.facebook_pixel !== undefined) updateSetting('facebook_pixel', req.body.facebook_pixel);
    if(req.body.tiktok_pixel !== undefined) updateSetting('tiktok_pixel', req.body.tiktok_pixel);
    if(req.body.zalo_pixel !== undefined) updateSetting('zalo_pixel', req.body.zalo_pixel);
    if(req.body.custom_script !== undefined) updateSetting('custom_script', req.body.custom_script);

    res.redirect('/ldt-panel/seo-marketing?success=1');
});

// --- Contacts Management ---
router.get('/contacts', (req, res) => {
    db.all(`SELECT * FROM contacts ORDER BY created_at DESC`, (err, contacts) => {
        res.render('admin/contacts', { contacts: contacts || [], path: '/ldt-panel/contacts' });
    });
});

router.get('/contacts/read/:id', (req, res) => {
    db.run(`UPDATE contacts SET is_read = 1 WHERE id = ?`, [req.params.id], (err) => {
        res.redirect('/ldt-panel/contacts');
    });
});

router.get('/contacts/delete/:id', (req, res) => {
    db.run(`DELETE FROM contacts WHERE id = ?`, [req.params.id], (err) => {
        res.redirect('/ldt-panel/contacts');
    });
});

// --- Gallery Management ---
router.get('/gallery', (req, res) => {
    db.all(`SELECT * FROM gallery_images ORDER BY id DESC`, (err, images) => {
        res.render('admin/gallery', { images: images, path: '/ldt-panel/gallery' });
    });
});

router.post('/gallery/add', upload.single('image'), (req, res) => {
    if (req.file) {
        const image = '/uploads/' + req.file.filename;
        db.run(`INSERT INTO gallery_images (image_url) VALUES (?)`, [image], () => {
            res.redirect('/ldt-panel/gallery');
        });
    } else {
        res.redirect('/ldt-panel/gallery');
    }
});

router.get('/gallery/delete/:id', (req, res) => {
    db.run(`DELETE FROM gallery_images WHERE id = ?`, [req.params.id], () => {
        res.redirect('/ldt-panel/gallery');
    });
});
// --- About Slider Management ---
router.get('/about-slider', (req, res) => {
    db.all(`SELECT * FROM about_images ORDER BY id DESC`, (err, images) => {
        res.render('admin/about-slider', { images: images, path: '/ldt-panel/about-slider' });
    });
});

router.post('/about-slider/add', upload.single('image'), (req, res) => {
    if (req.file) {
        const image = '/uploads/' + req.file.filename;
        db.run(`INSERT INTO about_images (image_url) VALUES (?)`, [image], () => {
            res.redirect('/ldt-panel/about-slider');
        });
    } else {
        res.redirect('/ldt-panel/about-slider');
    }
});

router.get('/about-slider/delete/:id', (req, res) => {
    db.run(`DELETE FROM about_images WHERE id = ?`, [req.params.id], () => {
        res.redirect('/ldt-panel/about-slider');
    });
});

// --- Videos Management ---
router.get('/videos', (req, res) => {
    db.all(`SELECT * FROM videos ORDER BY id DESC`, (err, videos) => {
        res.render('admin/videos', { videos: videos, path: '/ldt-panel/videos' });
    });
});

router.post('/videos/add', (req, res) => {
    const { title, youtube_link } = req.body;
    db.run(`INSERT INTO videos (title, youtube_link) VALUES (?, ?)`, [title, youtube_link], () => {
        res.redirect('/ldt-panel/videos');
    });
});

router.get('/videos/delete/:id', (req, res) => {
    db.run(`DELETE FROM videos WHERE id = ?`, [req.params.id], () => {
        res.redirect('/ldt-panel/videos');
    });
});

// --- Change Password ---
router.get('/change-password', (req, res) => {
    res.render('admin/change-password', { path: '/ldt-panel/change-password', error: null, success: null });
});

router.post('/change-password', async (req, res) => {
    const { current_password, new_password, confirm_password } = req.body;
    
    if (new_password !== confirm_password) {
        return res.render('admin/change-password', { path: '/ldt-panel/change-password', error: 'Mật khẩu mới không khớp!', success: null });
    }

    const userId = req.session.user.id;

    // User from DB
    db.get(`SELECT * FROM users WHERE id = ?`, [userId], async (err, user) => {
        if (!user) {
            return res.render('admin/change-password', { path: '/ldt-panel/change-password', error: 'Không tìm thấy tài khoản!', success: null });
        }
        const match = await bcrypt.compare(current_password, user.password);
        if (!match) {
            return res.render('admin/change-password', { path: '/ldt-panel/change-password', error: 'Mật khẩu hiện tại không đúng!', success: null });
        }

        const hashed = await bcrypt.hash(new_password, 10);
        db.run(`UPDATE users SET password = ? WHERE id = ?`, [hashed, userId], (err) => {
            if (err) {
                return res.render('admin/change-password', { path: '/ldt-panel/change-password', error: 'Lỗi cơ sở dữ liệu!', success: null });
            }
            res.render('admin/change-password', { path: '/ldt-panel/change-password', error: null, success: 'Đổi mật khẩu thành công!' });
        });
    });
});

module.exports = router;
