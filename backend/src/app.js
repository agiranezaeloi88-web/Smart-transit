import express from 'express';
import accountRoutes from './routes/account.js';
import paymentRoutes from './routes/payments.js';
import transportRoutes from './routes/transport.js';
import reservationRoutes from './routes/reservations.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'smarttransit-api'
  });
});

app.use('/api/account', accountRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/transport', transportRoutes);
app.use('/api/reservations', reservationRoutes);

app.use((error, _req, res, _next) => {
  console.error('API error:', error.message);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

export default app;
