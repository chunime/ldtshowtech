const db = require('./database');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        setting_key TEXT UNIQUE NOT NULL,
        setting_value TEXT NOT NULL
    )`);

    // Insert default hero image if not exists
    db.get(`SELECT * FROM settings WHERE setting_key = 'hero_image'`, (err, row) => {
        if (!row) {
            db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, 
                ['hero_image', 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?ixlib=rb-1.2.1&auto=format&fit=crop&w=1950&q=80']);
            console.log('Đã thêm setting hero_image mặc định');
        } else {
            console.log('Setting hero_image đã tồn tại');
        }
    });
    
    // Thêm các setting cho text hero nếu cần
    db.get(`SELECT * FROM settings WHERE setting_key = 'hero_title'`, (err, row) => {
        if(!row) {
            db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, 
                ['hero_title', 'Trio AV Offers You a Taste of What You Desire']);
        }
    });
    
    db.get(`SELECT * FROM settings WHERE setting_key = 'hero_subtitle'`, (err, row) => {
        if(!row) {
            db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, 
                ['hero_subtitle', 'Từ triển lãm, hội thảo, hội nghị, ra mắt sản phẩm đến các buổi tiệc tối Gala. Chúng tôi cung cấp ý tưởng sáng tạo vô hạn với công nghệ tiên tiến nhất.']);
        }
    });

    // Add About Us settings
    db.get(`SELECT * FROM settings WHERE setting_key = 'about_title'`, (err, row) => {
        if(!row) {
            db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, ['about_title', 'Về Chúng Tôi']);
        }
    });

    db.get(`SELECT * FROM settings WHERE setting_key = 'about_description'`, (err, row) => {
        if(!row) {
            db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, 
                ['about_description', 'LDT ShowTech được xây dựng trên một danh tiếng vững chắc về chuyên môn kỹ thuật từ nhiều dự án lớn mà chúng tôi đã hỗ trợ trong suốt những năm qua.\n\nChúng tôi mang đến góc nhìn độc đáo, sự hiểu biết sâu sắc cùng những điểm nhấn cá nhân, biến chúng tôi trở thành lựa chọn ưu tiên của khách hàng trong mọi lĩnh vực sự kiện, từ hội nghị, hội thảo đến biểu diễn nghệ thuật.']);
        }
    });

    // Create gallery_images table
    db.run(`CREATE TABLE IF NOT EXISTS gallery_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        image_url TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create contacts table
    db.run(`CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        phone TEXT,
        message TEXT,
        is_read INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create categories table
    db.run(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE
    )`, (err) => {
        if (!err) {
            db.get(`SELECT COUNT(*) as count FROM categories`, (err, row) => {
                if (row && row.count === 0) {
                    const defaultCategories = ['Âm thanh (Audio)', 'Ánh sáng (Lighting)', 'Video', 'Khác (Others/Flightcase)'];
                    defaultCategories.forEach(cat => {
                        db.run(`INSERT INTO categories (name) VALUES (?)`, [cat]);
                    });
                    console.log('Đã tạo các danh mục mặc định.');
                }
            });
        }
    });

    // Add email settings
    const emailSettings = [
        { key: 'email_sender', value: '' },
        { key: 'email_password', value: '' },
        { key: 'email_receiver', value: '' }
    ];

    emailSettings.forEach(setting => {
        db.get(`SELECT * FROM settings WHERE setting_key = ?`, [setting.key], (err, row) => {
            if (!row) {
                db.run(`INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)`, [setting.key, setting.value]);
            }
        });
    });

    // Add is_featured to services if not exists
    db.run(`ALTER TABLE services ADD COLUMN is_featured INTEGER DEFAULT 0`, (err) => {
        if (err) {
            // Column might already exist
            console.log('Cột is_featured đã tồn tại hoặc có lỗi:', err.message);
        } else {
            console.log('Đã thêm cột is_featured vào bảng services');
            // Mark the sample services as featured
            db.run(`UPDATE services SET is_featured = 1`);
        }
    });

    // Seed sample services if empty
    db.get(`SELECT COUNT(*) as count FROM services`, (err, row) => {
        if (row && row.count === 0) {
            const sampleServices = [
                {
                    title: 'Âm thanh (Audio)',
                    category: 'Thiết bị Âm thanh',
                    description: 'Hệ thống âm thanh chuyên nghiệp cho mọi sự kiện, từ hội thảo đến đại nhạc hội.',
                    content: 'Chúng tôi cung cấp hệ thống loa, mixer, micro từ các thương hiệu hàng đầu thế giới...',
                    image: '/images/hoatdong/CHU_0196.jpg'
                },
                {
                    title: 'Ánh sáng (Lighting)',
                    category: 'Thiết bị Ánh sáng',
                    description: 'Thiết kế ánh sáng ấn tượng và đẳng cấp, tạo nên không gian sự kiện lung linh.',
                    content: 'Hệ thống đèn Moving Head, LED Wash, Par LED, Console điều khiển ánh sáng chuyên nghiệp...',
                    image: '/images/hoatdong/CHU_9439.jpg'
                },
                {
                    title: 'Màn hình Video',
                    category: 'Thiết bị Trình chiếu',
                    description: 'Trình chiếu sắc nét với công nghệ màn hình LED tiên tiến nhất hiện nay.',
                    content: 'Màn hình LED P2, P3 indoor và outdoor, bộ xử lý hình ảnh 4K...',
                    image: '/images/hoatdong/CHU_9913.jpg'
                },
                {
                    title: 'Tổ chức Sự kiện',
                    category: 'Dịch vụ Trọn gói',
                    description: 'Giải pháp tổ chức sự kiện trọn gói chuyên nghiệp, sáng tạo và tận tâm.',
                    content: 'Tư vấn ý tưởng, thiết kế phối cảnh 3D, quản lý rủi ro và điều phối sự kiện...',
                    image: '/images/hoatdong/CHU_9302.jpg'
                }
            ];

            sampleServices.forEach(s => {
                db.run(`INSERT INTO services (title, category, description, content, image) VALUES (?, ?, ?, ?, ?)`,
                    [s.title, s.category, s.description, s.content, s.image]);
            });
            console.log('Đã tạo 4 dịch vụ mẫu.');
        }
    });
});
