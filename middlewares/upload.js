const multer = require('multer');
const path = require('path');
const sharp = require('sharp');

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Chỉ hỗ trợ upload file hình ảnh!'), false);
    }
};

const upload = multer({ 
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

const uploadAndResize = (fieldName) => {
    return [
        upload.single(fieldName),
        async (req, res, next) => {
            if (!req.file) return next();
            
            let ext = path.extname(req.file.originalname);
            if (!ext) ext = '.jpg';
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const filename = uniqueSuffix + ext;
            const outputPath = path.join(__dirname, '../public/uploads/', filename);

            try {
                const image = sharp(req.file.buffer);
                const metadata = await image.metadata();
                
                if (metadata.width > 1920) {
                    await image.resize(1920, null, { withoutEnlargement: true }).toFile(outputPath);
                } else {
                    await image.toFile(outputPath);
                }

                req.file.filename = filename;
                next();
            } catch (err) {
                console.error('Lỗi khi xử lý ảnh:', err);
                next(err);
            }
        }
    ];
};

module.exports = {
    single: uploadAndResize
};
