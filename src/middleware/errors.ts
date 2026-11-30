import type { ErrorRequestHandler, RequestHandler } from 'express';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'Route not found'));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  // express.json() reports invalid JSON before the request reaches a route.
  if (error?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON' });
    return;
  }
  if (error?.type === 'entity.too.large') {
    res.status(400).json({ error: 'Request body is too large' });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  // Do not log errors that might contain credentials or return database details.
  console.error('Unexpected request error');
  res.status(500).json({ error: 'Internal server error' });
};
