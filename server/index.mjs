import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkDatabaseHealth, getPool, initDatabaseSchema } from './db/pool.mjs';
import {
  AuthError,
  resolveSubmitterProfilesForAdmin,
  verifyAdminRequest,
  verifyAuthenticatedRequest,
} from './auth/verifyFirebaseToken.mjs';
import { validateFeedbackPayload, ValidationError } from './feedback/validation.mjs';
import {
  attachSubmitterProfiles,
  ConfigError,
  ConflictError,
  insertFeedbackRecord,
  listFeedbackRecords,
  serializeFeedbackCsv,
  serializeFeedbackMigrationJson,
} from './feedback/repository.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const DATASET_PATH = path.resolve(__dirname, '../src/data/elefit_thunder_export.json');

// Lightweight in-memory rate limit for unauthenticated anonymous feedback submissions
const ANON_RATE_WINDOW_MS = 15 * 60 * 1000;
const ANON_RATE_MAX_PER_IP = 10;
const anonSubmissionsByIp = new Map();

function checkAnonIpRateLimit(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null) ||
    req.socket?.remoteAddress ||
    'unknown';
  const now = Date.now();
  const recent = (anonSubmissionsByIp.get(rawIp) || []).filter(
    (ts) => now - ts < ANON_RATE_WINDOW_MS,
  );
  if (recent.length >= ANON_RATE_MAX_PER_IP) {
    return false;
  }
  recent.push(now);
  anonSubmissionsByIp.set(rawIp, recent);
  return true;
}

function getAllowedOrigins() {
  return (process.env.ALLOWED_ORIGINS || '*')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

function loadSanitizedDataset() {
  try {
    return JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  } catch (err) {
    console.warn('[api] Could not load sanitized export dataset:', err.message);
    return null;
  }
}

const dataset = loadSanitizedDataset();

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  } else if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new ValidationError('Payload too large'));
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
        reject(new ValidationError('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function buildPublishedOverview() {
  if (!dataset) return null;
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
  if (!dataset) return null;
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
        alias:
          alias && alias.trim().toLowerCase() !== e.name.trim().toLowerCase() ? alias.trim() : null,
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
        alias:
          alias && alias.trim().toLowerCase() !== e.name.trim().toLowerCase() ? alias.trim() : null,
        score: e.score,
      };
    }),
  };
}

function handleApiError(res, err) {
  if (
    err instanceof AuthError ||
    err instanceof ValidationError ||
    err instanceof ConflictError ||
    err instanceof ConfigError
  ) {
    sendJson(res, err.statusCode, { error: err.message });
    return;
  }
  console.error('[api] Unexpected error:', err instanceof Error ? err.message : 'Unknown error');
  sendJson(res, 500, { error: 'Internal server error.' });
}

export function createAppServer() {
  return http.createServer(async (req, res) => {
    setCorsHeaders(req, res);

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        const database = await checkDatabaseHealth();
        sendJson(res, 200, {
          status: 'ok',
          service: 'elefit-challenge-api',
          timestamp: new Date().toISOString(),
          database: {
            configured: database.configured,
            connected: database.connected,
          },
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/challenge/overview') {
        const overview = buildPublishedOverview();
        if (!overview) {
          sendJson(res, 503, { error: 'Published challenge dataset unavailable.' });
          return;
        }
        sendJson(res, 200, overview);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/challenge/published-leaderboard') {
        const lb = buildPublishedLeaderboard();
        if (!lb) {
          sendJson(res, 503, { error: 'Published leaderboard dataset unavailable.' });
          return;
        }
        sendJson(res, 200, lb);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/challenge/scoring') {
        if (!dataset) {
          sendJson(res, 503, { error: 'Scoring dataset unavailable.' });
          return;
        }
        sendJson(res, 200, dataset.scoring);
        return;
      }

      // ─── FEEDBACK ENDPOINTS (PostgreSQL temporary storage, zero Firestore dual writes) ───
      if (req.method === 'POST' && pathname === '/api/feedback') {
        const pool = getPool();
        if (!pool) {
          sendJson(res, 503, { error: 'Feedback database is not configured.' });
          return;
        }

        const hasAuthHeader = Boolean(
          typeof req.headers.authorization === 'string' && req.headers.authorization.trim(),
        );
        const verified = hasAuthHeader ? await verifyAuthenticatedRequest(req) : null;
        const body = await readBody(req);
        const validated = validateFeedbackPayload(body);

        if (!verified && !validated.isAnonymous) {
          throw new AuthError(
            401,
            'Please sign in with your EleFit account to submit identified feedback.',
          );
        }

        if (!verified && !checkAnonIpRateLimit(req)) {
          sendJson(res, 429, {
            error: 'Too many anonymous feedback submissions. Please wait a few minutes and try again.',
          });
          return;
        }

        // NOTE: Never log verified.uid alongside feedback id or Authorization header
        // so anonymous submissions cannot be correlated via server logs.
        const saved = await insertFeedbackRecord(pool, validated, verified?.uid ?? null);
        sendJson(res, 201, saved);
        return;
      }

      if (req.method === 'GET' && pathname === '/api/admin/feedback') {
        const pool = getPool();
        if (!pool) {
          sendJson(res, 503, { error: 'Feedback database is not configured.' });
          return;
        }

        const verifiedAdmin = await verifyAdminRequest(req);
        const rawRecords = await listFeedbackRecords(pool, {
          challengeId: url.searchParams.get('challengeId') || undefined,
          startDate: url.searchParams.get('startDate') || undefined,
          endDate: url.searchParams.get('endDate') || undefined,
        });
        const profileMap = await resolveSubmitterProfilesForAdmin(verifiedAdmin, rawRecords);
        const records = attachSubmitterProfiles(rawRecords, profileMap);
        sendJson(res, 200, { records });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/admin/feedback/export') {
        const pool = getPool();
        if (!pool) {
          sendJson(res, 503, { error: 'Feedback database is not configured.' });
          return;
        }

        const verifiedAdmin = await verifyAdminRequest(req);
        const format = (url.searchParams.get('format') || 'csv').toLowerCase();
        if (format !== 'csv' && format !== 'json') {
          sendJson(res, 400, { error: 'Export format must be "csv" or "json".' });
          return;
        }

        const rawRecords = await listFeedbackRecords(pool, {
          challengeId: url.searchParams.get('challengeId') || undefined,
          startDate: url.searchParams.get('startDate') || undefined,
          endDate: url.searchParams.get('endDate') || undefined,
        });
        const profileMap = await resolveSubmitterProfilesForAdmin(verifiedAdmin, rawRecords);
        const records = attachSubmitterProfiles(rawRecords, profileMap);

        const dateStamp = new Date().toISOString().slice(0, 10);
        if (format === 'json') {
          const jsonPayload = serializeFeedbackMigrationJson(records);
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Disposition': `attachment; filename="elefit-challenge-feedback-${dateStamp}.json"`,
          });
          res.end(jsonPayload);
          return;
        }

        const csvPayload = serializeFeedbackCsv(records);
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="elefit-challenge-feedback-${dateStamp}.csv"`,
        });
        res.end(csvPayload);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      handleApiError(res, err);
    }
  });
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  initDatabaseSchema()
    .catch((err) => {
      console.error('[pg] Schema initialization error:', err.message);
    })
    .finally(() => {
      const server = createAppServer();
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`EleFit Challenge API listening on port ${PORT}`);
      });
    });
}
