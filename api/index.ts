import { createApiApp } from '../server/app.ts';

// Vercel Serverless Function entry point handling all /api/* requests.
const app = createApiApp();

export default app;
