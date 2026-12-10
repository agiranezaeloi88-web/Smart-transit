import express from 'express';

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'smarttransit-api'
  });
});

export default app;
