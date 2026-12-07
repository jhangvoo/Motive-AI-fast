import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import crypto from 'crypto';
import os from 'os';
import { createServer as createViteServer } from 'vite';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Enable SIMD and set concurrency for better performance (GPU/CPU optimization)
sharp.simd(true);
sharp.concurrency(Math.max(1, os.cpus().length - 1));

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  // Cache for optimized images
  const optimizationCache = new Map<string, { source: string, target: string }>();

  // Setup Multer for temporary storage
  const upload = multer({ 
    dest: 'uploads/',
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
  });

  if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
  }

  /**
   * API Endpoint: Optimize Images for Face Swap
   * Resizes images to 512-768px for faster processing and lower token usage.
   */
  app.post('/api/optimize-images', upload.fields([
    { name: 'source', maxCount: 1 },
    { name: 'target', maxCount: 1 }
  ]), async (req, res) => {
    let sourcePath = '';
    let targetPath = '';

    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      if (!files || !files.source || !files.target) {
        return res.status(400).json({ error: 'Source and Target images are required.' });
      }

      sourcePath = files.source[0].path;
      targetPath = files.target[0].path;

      const sourceRaw = fs.readFileSync(sourcePath);
      const targetRaw = fs.readFileSync(targetPath);

      // Generate cache key
      const cacheKey = crypto.createHash('md5')
        .update(sourceRaw)
        .update(targetRaw)
        .digest('hex');

      if (optimizationCache.has(cacheKey)) {
        return res.json({ ...optimizationCache.get(cacheKey), mimeType: 'image/jpeg' });
      }

      // 1. Preprocessing (Resizing for performance)
      // Source face: 512px
      const sourceOptimized = await sharp(sourceRaw)
        .resize(512, 512, { fit: 'cover' })
        .jpeg({ quality: 90 })
        .toBuffer();

      // Target scene: 768px
      const targetOptimized = await sharp(targetRaw)
        .resize(768, 768, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer();

      const result = {
        source: sourceOptimized.toString('base64'),
        target: targetOptimized.toString('base64')
      };

      // Store in cache (limit size to 100 items)
      if (optimizationCache.size > 100) {
        const firstKey = optimizationCache.keys().next().value;
        if (firstKey) optimizationCache.delete(firstKey);
      }
      optimizationCache.set(cacheKey, result);

      res.json({
        ...result,
        mimeType: 'image/jpeg'
      });

    } catch (error) {
      console.error('Optimization Error:', error);
      res.status(500).json({ error: 'Failed to optimize images for processing.' });
    } finally {
      // Cleanup temp files
      if (sourcePath && fs.existsSync(sourcePath)) fs.unlinkSync(sourcePath);
      if (targetPath && fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MotiveAI Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
