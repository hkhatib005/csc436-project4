import type { RequestHandler } from 'express';

export const requestLogger: RequestHandler = (req, res, next) => {
  const started = performance.now();
  const path = req.path;
  res.on('finish', () => {
    const milliseconds = (performance.now() - started).toFixed(1);
    console.log(`${req.method} ${path} ${res.statusCode} ${milliseconds}ms`);
  });
  next();
};
