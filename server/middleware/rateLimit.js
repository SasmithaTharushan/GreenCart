import rateLimit from 'express-rate-limit';

// Counts are kept in memory, so on serverless hosting each instance counts separately.
// That slows down guessing; use a shared store (for example Redis) for a strict limit.
const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { success: false, message },
  });

export const loginLimiter = limiter(10, 'Too many attempts. Please try again in 15 minutes.');
export const formLimiter = limiter(20, 'Too many submissions. Please try again later.');
