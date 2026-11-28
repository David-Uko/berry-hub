import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import events from './routes/events.js';
import adminRoutes from './routes/admin.js';

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Render/Railway/Vercel for rate limiting
app.use(helmet());
app.use(cors()); // mobile apps don't send browser origins; tighten this when the website launches
app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'berry-hub-api' }));
app.use('/events', events);
app.use('/admin', adminRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'server error' });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, '0.0.0.0', () => console.log(`Berry Hub API listening on http://localhost:${port}`));
