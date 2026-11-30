import express from 'express';
import reservationsRouter from './src/routes/reservations.js';
import { requestLogger } from './src/middleware/logger.js';
import { errorHandler, notFound } from './src/middleware/errors.js';

const app = express();
app.disable('x-powered-by');
app.use(requestLogger);
app.use(express.json());
app.get('/', (_req, res) => {
  res.status(200).json({
    message: 'Campus Study Room Reservation API',
    endpoints: [
      'GET /', 'GET /api/reservations', 'GET /api/reservations?status=confirmed',
      'GET /api/reservations/:id', 'POST /api/reservations',
      'PUT /api/reservations/:id', 'DELETE /api/reservations/:id',
    ],
  });
});
app.use('/api/reservations', reservationsRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
