const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const japaRoutes = require('./routes/japaRoutes');
const sacredLibraryRoutes = require('./routes/sacredLibraryRoutes');
const panchangamRoutes = require('./routes/panchangamRoutes');
const contentRoutes = require('./routes/contentRoutes');
const userProfileRoutes = require('./routes/userProfileRoutes');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const app = express();

// Security headers and JSON body limits
// (CSP allows the built web app's Google Fonts and keeps plain-http localhost working)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'blob:'],
        'media-src': ["'self'", 'blob:'],
        'connect-src': ["'self'"],
        'upgrade-insecure-requests': null,
      },
    },
  })
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN && process.env.CORS_ORIGIN !== '*'
      ? process.env.CORS_ORIGIN.split(',').map((item) => item.trim())
      : true,
    credentials: true,
  })
);
// App content (temples, Explore, Devotion, horoscope, festivals…) — mounted before the
// global 64kb JSON parser because admin content updates can be larger.
app.use('/api/content', contentRoutes);
// User profile (name, photo, family, Explore favourites…) — also allows larger bodies for the photo
app.use('/api/user-profile', userProfileRoutes);

app.use(express.json({ limit: '64kb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    environment: process.env.NODE_ENV || 'development',
  });
});

// Authentication, Japa Sync, Sacred Library & Daily Panchangam routes
app.use('/api/auth', authRoutes);
app.use('/api/japa', japaRoutes);
app.use('/api/sacred-library', sacredLibraryRoutes);
app.use('/api/panchangam', panchangamRoutes);

// Serve the built web app (frontend/dist) so the whole app runs at http://localhost:5000
// without a separate frontend dev server. Rebuild it with `npm run build` in frontend.
const webAppDir = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(path.join(webAppDir, 'index.html'))) {
  app.use(express.static(webAppDir, { index: 'index.html' }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(webAppDir, 'index.html')));
}

// 404 and centralized error handlers
app.use(notFound);
app.use(errorHandler);

module.exports = app;
