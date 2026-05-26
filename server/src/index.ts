import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
// We'll import these when they are implemented in Phase 2
// import { commitsRouter } from './routes/commits'
// import { branchesRouter } from './routes/branches'
// import { reposRouter } from './routes/repos'

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '10mb' }));

// app.use('/api/commits', commitsRouter)
// app.use('/api/branches', branchesRouter)
// app.use('/api/repos', reposRouter)

app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`DiffHub server running on port ${PORT}`);
});

export default app;
