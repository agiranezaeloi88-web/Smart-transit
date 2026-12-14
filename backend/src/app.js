import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'smarttransit-api'
  });
});

app.use('/api/auth', authRoutes);

app.use((error, _req, res, _next) => {
  console.error('API error:', error.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

export default app;
