import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { academicsRouter } from './routes/academics.js';
import { adminUsersRouter } from './routes/adminUsers.js';
import { attendanceRouter } from './routes/attendance.js';
import { cancellationsRouter } from './routes/cancellations.js';
import { gradesRouter } from './routes/grades.js';
import { announcementsRouter } from './routes/announcements.js';
import { remindersRouter } from './routes/reminders.js';
import { supportRouter } from './routes/support.js';
import { ftouriRouter } from './routes/ftouri.js';
import { meRouter } from './routes/me.js';
import { chatbotRouter } from './routes/chatbot';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      project: env.FIREBASE_PROJECT_ID,
      timezone: 'Africa/Tunis',
    });
  });

  app.use('/api/me', meRouter);
  app.use('/api/admin/users', adminUsersRouter);
  app.use('/api', academicsRouter);
  app.use('/api', attendanceRouter);
  app.use('/api', cancellationsRouter);
  app.use('/api', gradesRouter);
  app.use('/api', announcementsRouter);
  app.use('/api', remindersRouter);
  app.use('/api', supportRouter);
  app.use('/api', ftouriRouter);
app.use('/api', chatbotRouter);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: 'INTERNAL_ERROR', message });
  });

  return app;
}
