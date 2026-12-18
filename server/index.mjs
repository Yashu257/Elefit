import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const DATASET_PATH = path.resolve(__dirname, '../src/data/elefit_thunder_export.json');

function loadSanitizedDataset() {
  const raw = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  return raw;
}

const dataset = loadSanitizedDataset();

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

// Build privacy-safe published overview & leaderboard projections (never exposes PII or raw submissions)
function buildPublishedOverview() {
  const participants = dataset.participants;
  const submissions = dataset.submissions;
  const approvedSubmissions = submissions.filter((s) => s.reviewStatus === 'approved').length;
  const completedCount = participants.filter(
    (p) => p.hasApprovedBaseline && p.hasApprovedFinal,
  ).length;

  return {
    challenge: {
      name: dataset.challenge.name,
      status: dataset.challenge.status,
      startDate: dataset.challenge.startDate,
      endDate: dataset.challenge.endDate,
      prizePot: dataset.challenge.prizePot,
      exportedAt: dataset.meta.exportedAt,
    },
    counts: {
      participants: participants.length,
      submissions: submissions.length,
      approvedSubmissions,
      completedScans: completedCount,
      completionRatePct:
        participants.length > 0 ? Math.round((completedCount / participants.length) * 100) : 0,
    },
  };
}

function formatParticipantDisplayName(primaryName, alias) {
  const cleanPrimary = typeof primaryName === 'string' ? primaryName.trim() : '';
  const cleanAlias = typeof alias === 'string' ? alias.trim() : '';
  if (!cleanPrimary && !cleanAlias) return 'EleFit Member';
  if (!cleanAlias) return cleanPrimary;
  if (!cleanPrimary) return cleanAlias;
  const normP = cleanPrimary.replace(/\s+/g, ' ').toLowerCase();
  const normA = cleanAlias.replace(/\s+/g, ' ').toLowerCase();
  if (normP === normA || normP.endsWith(`(${normA})`)) return cleanPrimary;
  return `${cleanPrimary} (${cleanAlias})`;
}

function buildPublishedLeaderboard() {
  const participantByUserId = new Map(dataset.participants.map((p) => [p.userId, p]));

  return {
    publishedAt: dataset.meta.exportedAt,
    challengeName: dataset.challenge.name,
    scoringNote: dataset.scoring.note,
    byAppPoints: dataset.leaderboard.byAppPoints.map((e) => {
      const p = participantByUserId.get(e.userId);
      const alias = e.alias ?? p?.alias ?? null;
      const displayName = formatParticipantDisplayName(e.name, alias);
      return {
        rank: e.rank,
        name: displayName,
        displayName,
        primaryName: e.name,
        alias: alias && alias.trim().toLowerCase() !== e.name.trim().toLowerCase() ? alias.trim() : null,
        points: e.points,
      };
    }),
    byInfographicMethod: dataset.leaderboard.byInfographicMethod.map((e) => {
      const p = participantByUserId.get(e.userId);
      const alias = e.alias ?? p?.alias ?? null;
      const displayName = formatParticipantDisplayName(e.name, alias);
      return {
        rank: e.rank,
        name: displayName,
        displayName,
        primaryName: e.name,
        alias: alias && alias.trim().toLowerCase() !== e.name.trim().toLowerCase() ? alias.trim() : null,
        score: e.score,
      };
    }),
  };
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      service: 'elefit-challenge-api',
      timestamp: new Date().toISOString(),
    });
    return;
  }

  if (req.method === 'GET' && pathname === '/api/challenge/overview') {
    sendJson(res, 200, buildPublishedOverview());
    return;
  }

  if (req.method === 'GET' && pathname === '/api/challenge/published-leaderboard') {
    sendJson(res, 200, buildPublishedLeaderboard());
    return;
  }

  if (req.method === 'GET' && pathname === '/api/challenge/scoring') {
    sendJson(res, 200, dataset.scoring);
    return;
  }

  // Feedback is written directly to Cloud Firestore (`challengeFeedback`) by the
  // portal frontend; the old file-based /api/feedback endpoints were removed
  // because Render's ephemeral disk wiped feedback_store.json on every restart.

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`EleFit Challenge API listening on port ${PORT}`);
});
