const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const validUrl = require('valid-url');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Database setup
const db = new sqlite3.Database('./urls.db', (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS urls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original_url TEXT NOT NULL,
    short_id TEXT UNIQUE NOT NULL,
    custom_alias TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    clicks INTEGER DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS analytics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    short_id TEXT NOT NULL,
    ip_address TEXT,
    user_agent TEXT,
    referrer TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (short_id) REFERENCES urls (short_id)
  )`);
});

// Base62 encoding/decoding functions
const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

function encodeBase62(num) {
  if (num === 0) return '0';
  let result = '';
  while (num > 0) {
    result = BASE62[num % 62] + result;
    num = Math.floor(num / 62);
  }
  return result;
}

function decodeBase62(str) {
  let num = 0;
  for (let i = 0; i < str.length; i++) {
    num = num * 62 + BASE62.indexOf(str[i]);
  }
  return num;
}

// Generate short URL
function generateShortUrl() {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return encodeBase62(timestamp + random);
}

// Routes
app.post('/api/shorten', async (req, res) => {
  try {
    const { url, customAlias } = req.body;
    
    // Validate URL
    if (!validUrl.isUri(url)) {
      return res.status(400).json({ error: 'Invalid URL provided' });
    }

    let shortId;
    
    // Check if custom alias is provided and available
    if (customAlias) {
      if (!/^[a-zA-Z0-9_-]{3,20}$/.test(customAlias)) {
        return res.status(400).json({ error: 'Custom alias must be 3-20 characters and contain only letters, numbers, underscores, and hyphens' });
      }
      
      const existingAlias = await new Promise((resolve, reject) => {
        db.get('SELECT short_id FROM urls WHERE custom_alias = ? OR short_id = ?', [customAlias, customAlias], (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });

      if (existingAlias) {
        return res.status(409).json({ error: 'Custom alias already in use' });
      }
      shortId = customAlias;
    } else {
      // Generate unique short ID
      let isUnique = false;
      while (!isUnique) {
        shortId = generateShortUrl();
        const existing = await new Promise((resolve, reject) => {
          db.get('SELECT short_id FROM urls WHERE short_id = ?', [shortId], (err, row) => {
            if (err) reject(err);
            else resolve(row);
          });
        });
        if (!existing) isUnique = true;
      }
    }

    // Insert into database
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO urls (original_url, short_id, custom_alias) VALUES (?, ?, ?)',
        [url, shortId, customAlias || null],
        function(err) {
          if (err) reject(err);
          else resolve(this.lastID);
        }
      );
    });

    res.json({
      originalUrl: url,
      shortUrl: `${req.protocol}://${req.get('host')}/${shortId}`,
      shortId: shortId,
      customAlias: customAlias || null
    });

  } catch (error) {
    console.error('Error shortening URL:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/:shortId', async (req, res) => {
  try {
    const { shortId } = req.params;

    // Get URL from database
    const url = await new Promise((resolve, reject) => {
      db.get('SELECT original_url FROM urls WHERE short_id = ? OR custom_alias = ?', [shortId, shortId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!url) {
      return res.status(404).json({ error: 'Short URL not found' });
    }

    // Update click count
    db.run('UPDATE urls SET clicks = clicks + 1 WHERE short_id = ? OR custom_alias = ?', [shortId, shortId]);

    // Record analytics
    db.run(
      'INSERT INTO analytics (short_id, ip_address, user_agent, referrer) VALUES (?, ?, ?, ?)',
      [shortId, req.ip, req.get('User-Agent'), req.get('Referrer')]
    );

    res.redirect(url.original_url);

  } catch (error) {
    console.error('Error redirecting:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/analytics/:shortId', async (req, res) => {
  try {
    const { shortId } = req.params;

    const analytics = await new Promise((resolve, reject) => {
      db.all(`
        SELECT 
          COUNT(*) as total_clicks,
          COUNT(DISTINCT ip_address) as unique_visitors,
          DATE(timestamp) as date,
          COUNT(*) as daily_clicks
        FROM analytics 
        WHERE short_id = ? 
        GROUP BY DATE(timestamp)
        ORDER BY date DESC
        LIMIT 30
      `, [shortId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    const urlInfo = await new Promise((resolve, reject) => {
      db.get('SELECT original_url, short_id, custom_alias, created_at, clicks FROM urls WHERE short_id = ? OR custom_alias = ?', [shortId, shortId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!urlInfo) {
      return res.status(404).json({ error: 'Short URL not found' });
    }

    res.json({
      urlInfo,
      analytics
    });

  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await new Promise((resolve, reject) => {
      db.get(`
        SELECT 
          COUNT(*) as total_urls,
          SUM(clicks) as total_clicks,
          COUNT(DISTINCT ip_address) as total_unique_visitors
        FROM urls 
        LEFT JOIN analytics ON urls.short_id = analytics.short_id
      `, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    res.json(stats);

  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`URL Shortener service running on port ${PORT}`);
  console.log(`API endpoints available at http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down gracefully...');
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('Database connection closed.');
    process.exit(0);
  });
});
