const express = require('express');
const router = express.Router();
const db = require('../db/database');

const fs = require('fs');
const path = require('path');

// Trang chủ
router.get('/', (req, res) => {
    // Lấy một số services và news để hiển thị trang chủ
    db.all(`SELECT * FROM services ORDER BY is_featured DESC, created_at DESC LIMIT 4`, (err, services) => {
        db.all(`SELECT * FROM news ORDER BY created_at DESC LIMIT 4`, (err, newsList) => {
            db.all(`SELECT * FROM about_images ORDER BY id DESC`, (err, aboutImages) => {
                db.all(`SELECT * FROM gallery_images ORDER BY id DESC`, (err, galleryImages) => {
                    db.all(`SELECT * FROM videos ORDER BY id DESC`, (err, videos) => {
                        const partnersDir = path.join(__dirname, '../public/images/khach-hang');
                        let partners = [];
                        if (fs.existsSync(partnersDir)) {
                            partners = fs.readdirSync(partnersDir).filter(f => f.match(/\.(jpg|jpeg|png|gif|svg|webp)$/i));
                        }

                        res.render('index', { 
                            title: 'LDT ShowTech', 
                            services: services || [], 
                            newsList: newsList || [],
                            partners: partners,
                            aboutImages: aboutImages || [],
                            galleryImages: galleryImages || [],
                            videos: videos || [],
                            path: '/',
                            req: req
                        });
                    });
                });
            });
        });
    });
});

const nodemailer = require('nodemailer');

// Handle contact form submission
router.post('/contact', (req, res) => {
    const { name, phone, message } = req.body;
    
    // Save to database
    db.run(`INSERT INTO contacts (name, phone, message) VALUES (?, ?, ?)`, [name, phone, message], function(err) {
        if (err) {
            console.error('Lỗi khi lưu liên hệ:', err);
            return res.status(500).send('Đã có lỗi xảy ra.');
        }

        // Get email settings
        db.all(`SELECT * FROM settings WHERE setting_key IN ('email_sender', 'email_password', 'email_receiver')`, (err, settings) => {
            if (!err && settings) {
                const config = {};
                settings.forEach(s => config[s.setting_key] = s.setting_value);
                
                if (config.email_sender && config.email_password && config.email_receiver) {
                    const isGmail = config.email_sender.toLowerCase().includes('@gmail.com');
                    
                    const transportConfig = isGmail ? {
                        service: 'gmail',
                        auth: {
                            user: config.email_sender,
                            pass: config.email_password
                        }
                    } : {
                        // Cấu hình SMTP cho email Mắt Bão (tên miền riêng)
                        host: 'mail.ldtshowtech.com', // Hoặc có thể là pro.emailserver.vn tùy gói dịch vụ Mắt Bão
                        port: 465,
                        secure: true,
                        auth: {
                            user: config.email_sender,
                            pass: config.email_password
                        },
                        tls: {
                            rejectUnauthorized: false
                        }
                    };

                    const transporter = nodemailer.createTransport(transportConfig);

                    const mailOptions = {
                        from: config.email_sender,
                        to: config.email_receiver,
                        subject: 'Liên hệ mới từ Website LDTShowtech',
                        text: `Bạn có một liên hệ mới:\n\nHọ và tên: ${name}\nSố điện thoại: ${phone}\nNội dung:\n${message}`
                    };

                    transporter.sendMail(mailOptions, (error, info) => {
                        if (error) {
                            console.error('Lỗi gửi email:', error);
                        } else {
                            console.log('Email sent: ' + info.response);
                        }
                    });
                }
            }
        });

        res.redirect('/?success=1#contact');
    });
});

// Trang dịch vụ (Services)
router.get('/services', (req, res) => {
    db.all(`SELECT * FROM services`, (err, services) => {
        res.render('services', { 
            title: 'Dịch vụ - LDTShowtech', 
            services: services || [],
            path: '/services'
        });
    });
});

// Trang chi tiết dịch vụ
router.get('/services/:id', (req, res) => {
    const id = req.params.id;
    db.get(`SELECT * FROM services WHERE id = ?`, [id], (err, service) => {
        if (!service) return res.status(404).render('404', { title: 'Không tìm thấy' });
        res.render('service-detail', { 
            title: service.title, 
            service: service,
            path: '/services'
        });
    });
});

// Trang tin tức
router.get('/news', (req, res) => {
    db.all(`SELECT * FROM news ORDER BY created_at DESC`, (err, newsList) => {
        res.render('news', { 
            title: 'Tin tức - LDTShowtech', 
            newsList: newsList || [],
            path: '/news'
        });
    });
});

// Trang chi tiết tin tức
router.get('/news/:slug', (req, res) => {
    const slug = req.params.slug;
    db.get(`SELECT * FROM news WHERE slug = ?`, [slug], (err, news) => {
        if (!news) return res.status(404).render('404', { title: 'Không tìm thấy' });
        res.render('news-detail', { 
            title: news.title, 
            news: news,
            path: '/news'
        });
    });
});

module.exports = router;
