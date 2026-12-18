import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { connectDB, getDbState } from './config/db.js';
import routes from './routes/index.js';
import authRoutes from './routes/authRoutes.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { AppError } from './utils/AppError.js';

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

const allowedOrigins = new Set(env.clientUrls);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (env.nodeEnv === 'development') return true;
  if (allowedOrigins.has(origin)) return true;
  try {
    const { hostname } = new URL(origin);
    if (env.allowVercelPreviews && /\.vercel\.app$/.test(hostname)) return true;
  } catch {
    return false;
  }
  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new AppError('Origine non autorisée par CORS.', 403, 'CORS_NOT_ALLOWED'));
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  }),
);
app.use(compression());
app.use(express.json({ limit: '500kb' }));
app.use(mongoSanitize({ replaceWith: '_' }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// Static parking photos uploaded via Multer
app.use('/uploads', express.static(path.resolve('uploads')));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.nodeEnv === 'test' ? 10000 : 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.nodeEnv === 'test' ? 10000 : 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: () => env.nodeEnv === 'test',
});

app.use(async (req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/', (_req, res) => {
  res.json({
    name: 'Smart Parking Casablanca API',
    version: '2.0.0',
    documentation: '/docs/API.md',
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  const state = getDbState();
  res.status(state.status === 'connected' ? 200 : 503).json({
    success: state.status === 'connected',
    data: {
      status: state.status,
      database: state.name,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api', routes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
