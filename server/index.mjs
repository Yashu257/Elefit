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
const FEEDBACK_STORE_PATH = path.resolve(__dirname, 'feedback_store.json');

function loadSanitizedDataset() {
  const raw = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  return raw;
}

const dataset = loadSanitizedDataset();

function readFeedbackStore() {
  try {
    if (!fs.existsSync(FEEDBACK_STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(FEEDBACK_STORE_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeFeedbackStore(items) {
  fs.writeFileSync(FEEDBACK_STORE_PATH, JSON.stringify(items, null, 2), 'utf8');
}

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

  if (req.method === 'POST' && pathname === '/api/feedback') {
    try {
      const body = await readBody(req);
      const overallRating = Number(body.overallRating);
      const appExperienceRating = Number(body.appExperienceRating);
      const suggestions = String(body.suggestions || '').trim().slice(0, 1000);
      const writtenFeedback = String(body.writtenFeedback || '').trim().slice(0, 2000);
      const favoriteAspect = String(body.favoriteAspect || '').trim().slice(0, 120);

      if (
        !Number.isFinite(overallRating) ||
        overallRating < 1 ||
        overallRating > 5 ||
        !Number.isFinite(appExperienceRating) ||
        appExperienceRating < 1 ||
        appExperienceRating > 5
      ) {
        sendJson(res, 400, { error: 'Ratings must be numbers between 1 and 5.' });
        return;
      }

      if (!suggestions && !writtenFeedback) {
        sendJson(res, 400, { error: 'Please include feedback or suggestions.' });
        return;
      }

      const record = {
        id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        challengeSlug: String(body.challengeSlug || 'thunder-fall-2026').slice(0, 64),
        overallRating,
        appExperienceRating,
        favoriteAspect,
        wouldRecommend: Boolean(body.wouldRecommend),
        suggestions,
        writtenFeedback,
        submittedByPublicId: body.submittedByPublicId ? 'Authenticated Member' : null,
        submittedAt: new Date().toISOString(),
        storageTarget: 'render-api',
      };

      const existing = readFeedbackStore();
      existing.unshift(record);
      writeFeedbackStore(existing);

      sendJson(res, 201, record);
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Bad request' });
    }
    return;
  }

  if (req.method === 'GET' && pathname === '/api/admin/feedback') {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!ADMIN_API_KEY || token !== ADMIN_API_KEY) {
      sendJson(res, 403, { error: 'Administrator authorization required.' });
      return;
    }

    const records = readFeedbackStore();
    sendJson(res, 200, { totalResponses: records.length, responses: records });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`EleFit Challenge API listening on port ${PORT}`);
});
