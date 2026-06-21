import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import config from './config/index.js';
import constructionRoutes from './modules/construction/index.js';
import { errorHandler, notFoundHandler } from './shared/middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', config.uploadDir)));

app.get('/health', (_req, res) => {
  res.json({ success: true, module: 'construction', status: 'ok' });
});

app.use('/api/construction', constructionRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
