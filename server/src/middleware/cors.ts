import { Request, Response, NextFunction } from 'express';
import cors, { CorsOptions } from 'cors';
import { config } from '../config';

const options: CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (curl, Postman, server-to-server)
    if (!origin) return callback(null, true);

    if (config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    callback(new Error(`CORS: origin '${origin}' is not allowed`));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Note-Unlock', 'X-CSRF-Token'],
  credentials: true,
};

export const corsMiddleware = cors(options);

// Preflight handler — must be registered before any authenticated routes
export function preflight(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
}
