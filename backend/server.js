require('dotenv').config();
const express = require('express');
const multer = require('multer');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const bcrypt  = require('bcrypt');
const jwt     = require('jsonwebtoken');

// Import AI services
const aiService = require('./ai-service');
const outfitGenerator = require('./outfit-generator');

const JWT_SECRET   = process.env.JWT_SECRET || 'super-secret-change-me';
const SALT_ROUNDS  = 10;

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create a default uploads directory first
    const uploadsDir = './uploads';
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});
const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Database setup
const db = new sqlite3.Database('./wardrobe.db', (err) => {
  if (err) console.error(err.message);
  
  // Create table with updated schema
  db.run(`
    CREATE TABLE IF NOT EXISTS garments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      image_path TEXT NOT NULL,
      category TEXT,
      color TEXT,
      material TEXT,
      style TEXT,
      temp_min INTEGER,
      temp_max INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

// Create users table if it doesn't exist
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      email        TEXT    UNIQUE NOT NULL,
      password_hash TEXT   NOT NULL,
      created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

app.post('/upload', authGuard, upload.single('image'), async (req, res) => {
  console.log('Received upload request:', req.file, req.body);

  if (!req.file) {
    return res.status(400).json({ error: 'No image provided' });
  }

  const userId = req.user.id.toString(); // Ensure consistent string format
  const imagePath = req.file.path;

  try {
    if (!process.env.GEMINI_API_KEY || !process.env.PINECONE_DB_KEY) {
      return res.status(503).json({
        error: 'AI services not configured',
        message: 'Gemini API and Pinecone API keys are required for garment analysis'
      });
    }

    console.log('[LOG] Using Node-only AI analysis...');
    const base64ImageFile = fs.readFileSync(imagePath, { encoding: 'base64' });
    const aiResult = await aiService.addItemWithAI(base64ImageFile, userId, req.file.filename);

    if (!aiResult.success) {
      return res.status(500).json({
        error: 'AI analysis failed',
        details: aiResult.error || 'Unable to analyse uploaded image'
      });
    }

    const { metadata } = aiResult;
    const imageUrl = `/uploads/${req.file.filename}`;

    // Convert temperature range string to array for frontend compatibility
    let tempRangeArray = null;
    if (metadata.suitable_temp_range && typeof metadata.suitable_temp_range === 'string') {
      const parts = metadata.suitable_temp_range.split('-');
      if (parts.length === 2) {
        tempRangeArray = [parseInt(parts[0]), parseInt(parts[1])];
        console.log('[DEBUG] Converted temp range string to array:', metadata.suitable_temp_range, '->', tempRangeArray);
      }
    }

    return res.json({
      success: true,
      aiPowered: true,
      garment: {
        category: metadata.category,
        color: metadata.colour,
        material: metadata.material,
        style: metadata.style_tags ? metadata.style_tags.join(', ') : '',
        type: metadata.type,
        gender: metadata.gender,
        pattern: metadata.pattern,
        fit: metadata.fit,
        occasion: metadata.occasion,
        short_description: metadata.short_description,
        key_attributes: metadata.key_attributes,
        suitable_temp_range: metadata.suitable_temp_range,
        temp_range: tempRangeArray,
        imagePath: req.file.path,
        imageUrl,
        fileName: req.file.filename
      }
    });

  } catch (err) {
    // Delete temp file on error
    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    if (err.response && err.response.data) {
      console.error('Processing service error:', err.response.data);
      return res
        .status(err.response.status || 500)
        .json(err.response.data);
    }
    console.error('Upload Error:', err);
    return res
      .status(500)
      .json({ error: 'Processing failed', details: err.message });
  }
});

// Bulk upload endpoint - accepts multiple files, returns AI analysis for all without saving
app.post('/bulk-upload', authGuard, upload.array('files', 20), async (req, res) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ error: 'No files provided' });
  }

  const userId = req.user.id;

  // Check if AI is configured
  if (!process.env.GEMINI_API_KEY || !process.env.PINECONE_DB_KEY) {
    // Clean up uploaded files
    req.files.forEach(file => {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    });

    return res.status(503).json({
      error: 'AI services not configured',
      message: 'Gemini API and Pinecone API keys are required for garment analysis'
    });
  }

  const results = [];
  const failedFiles = [];

  for (const file of req.files) {
    try {
      console.log(`[LOG] Processing bulk file: ${file.filename}`);
      const imagePath = file.path;
      const base64ImageFile = fs.readFileSync(imagePath, { encoding: 'base64' });
      const aiResult = await aiService.addItemWithAI(base64ImageFile, userId, file.filename);

      if (!aiResult.success) {
        failedFiles.push({
          fileName: file.filename,
          error: aiResult.error || 'AI analysis failed'
        });
        continue;
      }

      const { metadata } = aiResult;
      const imageUrl = `/uploads/${file.filename}`;

      // Convert temperature range string to array
      let tempRangeArray = null;
      if (metadata.suitable_temp_range && typeof metadata.suitable_temp_range === 'string') {
        const parts = metadata.suitable_temp_range.split('-');
        if (parts.length === 2) {
          tempRangeArray = [parseInt(parts[0]), parseInt(parts[1])];
        }
      }

      results.push({
        success: true,
        garment: {
          category: metadata.category,
          color: metadata.colour,
          material: metadata.material,
          style: metadata.style_tags ? metadata.style_tags.join(', ') : '',
          type: metadata.type,
          gender: metadata.gender,
          pattern: metadata.pattern,
          fit: metadata.fit,
          occasion: metadata.occasion,
          short_description: metadata.short_description,
          key_attributes: metadata.key_attributes,
          suitable_temp_range: metadata.suitable_temp_range,
          temp_range: tempRangeArray,
          imagePath: file.path,
          imageUrl,
          fileName: file.filename
        }
      });
    } catch (err) {
      console.error(`Error processing ${file.filename}:`, err.message);
      failedFiles.push({
        fileName: file.filename,
        error: err.message || 'Processing error'
      });
    }
  }

  res.json({
    success: results.length > 0,
    processed: results.length,
    failed: failedFiles.length,
    garments: results,
    failedFiles: failedFiles.length > 0 ? failedFiles : undefined
  });
});

// Bulk save endpoint - accepts array of garments and saves all to DB and Pinecone
app.post('/bulk-garments', authGuard, async (req, res) => {
  const userId = req.user.id;
  const { garments } = req.body;

  if (!Array.isArray(garments) || garments.length === 0) {
    return res.status(400).json({ error: 'garments array is required and must not be empty' });
  }

  const savedGarments = [];
  const failedGarments = [];
  const dbInsertErrors = [];

  for (const garment of garments) {
    const { fileName } = garment;

    if (!fileName) {
      failedGarments.push({ garment, error: 'fileName is required' });
      continue;
    }

    const imagePath = path.join(__dirname, 'uploads', fileName);

    if (!fs.existsSync(imagePath)) {
      failedGarments.push({ garment, error: 'Image file not found' });
      continue;
    }

    try {
      // Insert to database
      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO garments 
           (user_id, image_path, category, color, material, style, temp_min, temp_max)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            userId,
            imagePath,
            garment.category || 'unknown',
            garment.color || 'unknown',
            garment.material || 'unknown',
            garment.style || 'unknown',
            Array.isArray(garment.temp_range) ? garment.temp_range[0] : null,
            Array.isArray(garment.temp_range) ? garment.temp_range[1] : null
          ],
          function (err) {
            if (err) {
              reject(err);
            } else {
              resolve(this.lastID);
            }
          }
        );
      });

      // Persist to Pinecone
      try {
        await persistGarmentToPinecone(userId.toString(), fileName, garment);
        savedGarments.push({ fileName, success: true });
      } catch (pineconeErr) {
        console.error(`Pinecone error for ${fileName}:`, pineconeErr);
        dbInsertErrors.push({ fileName, error: pineconeErr.message });
      }
    } catch (dbErr) {
      console.error(`DB error for ${fileName}:`, dbErr);
      failedGarments.push({ fileName, error: dbErr.message });
    }
  }

  res.json({
    success: savedGarments.length === garments.length,
    saved: savedGarments.length,
    failed: failedGarments.length + dbInsertErrors.length,
    savedGarments,
    failedGarments: failedGarments.length > 0 ? failedGarments : undefined,
    pineconeErrors: dbInsertErrors.length > 0 ? dbInsertErrors : undefined
  });
});


app.get('/garments', authGuard, (req, res) => {
  const userId = req.user.id;
  const sql = `
    SELECT
      id,
      user_id    AS userId,
      image_path AS imagePath,
      category,
      color,
      material,
      style,
      temp_min   AS temp_min,
      temp_max   AS temp_max,
      created_at AS created_at
    FROM garments
    WHERE user_id = ?
    ORDER BY created_at DESC
  `;

  db.all(sql, [userId], (err, rows) => {
    if (err) {
      console.error('DB list error:', err);
      return res
        .status(500)
        .json({ success: false, error: 'Database error listing garments' });
    }

    // Map rows to include web‐accessible imageUrl
    const garments = rows.map(r => ({
      id:         r.id,
      userId:     r.userId,
      category:   r.category,
      color:      r.color,
      material:   r.material,
      style:      r.style,
      temp_min:   r.temp_min,
      temp_max:   r.temp_max,
      created_at: r.created_at,
      imageUrl:   '/uploads/' + path.basename(r.imagePath)
    }));

    res.json({ success: true, garments });
  });
});


// Handle favicon requests
app.get('/favicon.ico', (req, res) => {
  res.status(204).end(); // No content
});

// Success page after upload
app.get('/success', (req, res) => {
  res.send(`
    <html>
      <head><title>Upload Success</title></head>
      <body>
        <h1>Upload Successful!</h1>
        <p>Your garment has been processed and saved.</p>
        <a href="/">Upload Another</a>
      </body>
    </html>
  `);
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Uploads served from ${path.join(__dirname, 'uploads')}`);
});

// ----------  AUTH ROUTES  ----------
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    db.run(
      'INSERT INTO users (email, password_hash) VALUES (?, ?)',
      [email, hash],
      function (err) {
        if (err) {
          if (err.code === 'SQLITE_CONSTRAINT') return res.status(409).json({ error: 'Email already exists' });
          return res.status(500).json({ error: 'Database error' });
        }
        res.status(201).json({ success: true, userId: this.lastID });
      }
    );
  } catch {
    res.status(500).json({ error: 'Hashing failed' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing fields' });

  db.get('SELECT id, password_hash FROM users WHERE email = ?', [email], async (err, row) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, row.password_hash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: row.id, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, userId: row.id });
  });
});

// ----------   TOKEN GUARD ----------
function authGuard(req, _res, next) {
  const hdr   = req.headers['authorization'] || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
  if (!token) return _res.status(401).json({ error: 'No token' });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    _res.status(401).json({ error: 'Invalid token' });
  }
}

function parseArrayField(value) {
  if (Array.isArray(value)) return value;
  if (value == null || value === '') return [];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Fall through to comma splitting.
    }
    return value.split(',').map(part => part.trim()).filter(Boolean);
  }
  return [value];
}

function parseTempRange(tempRange) {
  if (Array.isArray(tempRange) && tempRange.length >= 2) {
    return [Number(tempRange[0]), Number(tempRange[1])];
  }

  if (typeof tempRange === 'string' && tempRange.includes('-')) {
    const [min, max] = tempRange.split('-').map(value => Number(value.trim()));
    if (Number.isFinite(min) && Number.isFinite(max)) {
      return [min, max];
    }
  }

  return null;
}

function buildPineconeMetadata(userId, fileName, garment) {
  const tempRange = parseTempRange(garment.temp_range);

  return {
    user_id: userId,
    img_int_id: fileName,
    category: garment.category || 'unknown',
    colour: garment.color || garment.colour || 'unknown',
    material: garment.material || 'unknown',
    style: garment.style || 'unknown',
    type: garment.type || garment.category || 'unknown',
    gender: garment.gender || 'unisex',
    pattern: garment.pattern || 'unknown',
    fit: garment.fit || 'unknown',
    occasion: garment.occasion || 'unknown',
    short_description: garment.short_description || '',
    key_attributes: parseArrayField(garment.key_attributes),
    style_tags: parseArrayField(garment.style_tags),
    suitable_temp_range: garment.suitable_temp_range || (tempRange ? `${tempRange[0]}-${tempRange[1]}` : 'unspecified')
  };
}

async function persistGarmentToPinecone(userId, fileName, garment) {
  const metadata = buildPineconeMetadata(userId, fileName, garment);
  const textPrompt = aiService.createTextPrompt(metadata);
  const embedding = await aiService.embedText(textPrompt);
  const index = await aiService.initialisePineconeIndex(process.env.PINECONE_INDEX_NAME);
  const uniqueImageId = `${userId}-${fileName}`;

  await aiService.storeInPinecone(index, uniqueImageId, embedding, metadata);
  return metadata;
}

// Save garment to database after user edits tags
app.post('/garments', authGuard, (req, res) => {
  const userId = req.user.id;
  const garment = req.body || {};
  const { fileName } = garment;

  if (!fileName) {
    return res.status(400).json({ error: 'fileName is required' });
  }

  // Construct the image path from fileName
  const imagePath = path.join(__dirname, 'uploads', fileName);
  
  // Verify the file exists
  if (!fs.existsSync(imagePath)) {
    return res.status(404).json({ error: 'Image file not found' });
  }

  // Save to database
  db.run(
    `INSERT INTO garments 
     (user_id, image_path, category, color, material, style, temp_min, temp_max)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      imagePath,
      garment.category || 'unknown',
      garment.color || 'unknown',
      garment.material || 'unknown',
      garment.style || 'unknown',
      Array.isArray(garment.temp_range) ? garment.temp_range[0] : null,
      Array.isArray(garment.temp_range) ? garment.temp_range[1] : null
    ],
    function (err) {
      if (err) {
        console.error('DB insert error:', err);
        return res.status(500).json({ error: 'Database error' });
      }

      const garmentId = this.lastID;

      (async () => {
        try {
          await persistGarmentToPinecone(userId.toString(), fileName, garment);

          res.json({
            success: true,
            id: garmentId,
            message: 'Garment saved successfully'
          });
        } catch (pineconeErr) {
          console.error('Pinecone upsert error:', pineconeErr);

          db.run('DELETE FROM garments WHERE id = ?', [garmentId], (deleteErr) => {
            if (deleteErr) {
              console.error('Rollback delete error:', deleteErr);
            }

            return res.status(500).json({
              error: 'Failed to store garment metadata in Pinecone',
              details: pineconeErr.message
            });
          });
        }
      })();
    }
  );
});

// ----------  AI ROUTES  ----------

// Get AI model info (e.g., available styles, categories)
app.get('/api/ai/model-info', authGuard, async (req, res) => {
  try {
    const info = await aiService.getModelInfo();
    res.json({ success: true, modelInfo: info });
  } catch (err) {
    console.error('AI model info error:', err);
    res.status(500).json({ error: 'Failed to fetch AI model info' });
  }
});

// ----------  AI-POWERED ENDPOINTS  ----------

// AI-powered outfit generation from text prompt
app.post('/api/generate-outfit', authGuard, async (req, res) => {
  try {
    const { prompt, strategy = 'semantic' } = req.body;
    const userId = req.user.id.toString();

    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    // Check if AI is configured
    if (!process.env.GEMINI_API_KEY || !process.env.PINECONE_DB_KEY) {
      return res.status(503).json({ 
        error: 'AI services not configured',
        message: 'Gemini API and Pinecone API keys are required for outfit generation'
      });
    }

    console.log('[LOG] Generating outfit for user:', userId, 'with prompt:', prompt);
    
    const result = await outfitGenerator.generateOutfitFromPrompt(prompt, userId, strategy);
    
    if (result.success) {
      res.json({
        success: true,
        outfits: result.outfits,
        totalMatches: result.totalMatches,
        searchPrompt: result.searchPrompt,
        aiPowered: true
      });
    } else {
      res.status(404).json({
        success: false,
        message: result.message || result.error,
        aiPowered: true
      });
    }

  } catch (err) {
    console.error('[ERROR] Outfit generation failed:', err);
    res.status(500).json({ 
      error: 'Outfit generation failed', 
      details: err.message,
      aiPowered: true
    });
  }
});

// Get AI configuration status
app.get('/api/ai-status', (req, res) => {
  const hasGemini = !!process.env.GEMINI_API_KEY;
  const hasPinecone = !!process.env.PINECONE_DB_KEY;
  const hasAI = hasGemini && hasPinecone;

  res.json({
    aiEnabled: hasAI,
    geminiConfigured: hasGemini,
    pineconeConfigured: hasPinecone,
    features: {
      advancedAnalysis: hasAI,
      semanticSearch: hasAI,
      smartOutfitGeneration: hasAI
    }
  });
});

// ----------  END AI ENDPOINTS  ----------
