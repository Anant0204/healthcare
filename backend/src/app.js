import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env.js';
import { corsOptions } from './config/cors.js';
import apiRoutes from './routes/index.js';
import { isAuthenticatedForumRequest } from './middleware/forumRateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

app.set('trust proxy', 1);

// Login has no attempt limit (client request), so the general API limit skips it too.
const LOGIN_PATHS = new Set(['/auth/login', '/auth/demo-login', '/family/auth/login', '/family/auth/demo-login']);

const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  // Signed-in forum traffic has its own per-user limit, so staff sharing one office IP don't block each other.
  skip: (req) =>
    process.env.NODE_ENV !== 'production' ||
    isAuthenticatedForumRequest(req) ||
    LOGIN_PATHS.has(req.path),
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests, please try again later.',
    },
  },
});

app.use(helmet());
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.NODE_ENV !== 'test') {
  app.use(morgan(env.NODE_ENV === 'development' ? 'dev' : 'combined'));
}

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Beaumont Connect API',
    health: '/api/health',
  });
});

app.use('/api', apiRateLimiter, apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
