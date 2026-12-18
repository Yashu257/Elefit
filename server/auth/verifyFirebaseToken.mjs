import crypto from 'node:crypto';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const CLOCK_SKEW_SECONDS = 300;
const ADMIN_ROLES = new Set(['admin', 'superAdmin']);

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

export class AuthError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
  }
}

function getProjectId() {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    ''
  );
}

function decodeBase64UrlJson(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const text = Buffer.from(normalized + pad, 'base64').toString('utf8');
  return JSON.parse(text);
}

function decodeBase64UrlBuffer(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function fetchGooglePublicCerts(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new AuthError(503, 'Unable to fetch Firebase signing certificates.');
  }
  const certs = await res.json();
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = certs;
  cachedCertsExpiresAt = now + Math.max(60, maxAgeSeconds) * 1000;
  return certs;
}

/**
 * Local development ONLY: verifies an ID token issued by the Firebase Auth Emulator
 * (which uses unsigned `alg: none` JWTs) by calling the local Auth Emulator's lookup API.
 */
async function verifyEmulatorIdToken(idToken, emulatorHost) {
  const baseUrl = /^https?:\/\//i.test(emulatorHost)
    ? emulatorHost.replace(/\/+$/, '')
    : `http://${emulatorHost.replace(/\/+$/, '')}`;

  const res = await fetch(
    `${baseUrl}/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!res.ok) {
    throw new AuthError(401, 'Invalid or expired Firebase Auth Emulator token.');
  }
  const body = await res.json();
  const user = Array.isArray(body.users) ? body.users[0] : null;
  if (!user?.localId) {
    throw new AuthError(401, 'Invalid or expired Firebase Auth Emulator token.');
  }

  let claims = {};
  if (typeof user.customAttributes === 'string' && user.customAttributes.trim()) {
    try {
      claims = JSON.parse(user.customAttributes);
    } catch {
      claims = {};
    }
  }

  return {
    uid: String(user.localId),
    claims,
    idToken,
  };
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Google's official
 * RS256 public X.509 certificates and strict claim checks per Firebase documentation.
 */
export async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    throw new AuthError(401, 'Missing Authorization Bearer token.');
  }

  const emulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
  if (emulatorHost) {
    return verifyEmulatorIdToken(idToken, emulatorHost);
  }

  const projectId = getProjectId();
  if (!projectId) {
    throw new AuthError(500, 'FIREBASE_PROJECT_ID is not configured on the server.');
  }

  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new AuthError(401, 'Malformed Firebase ID token.');
  }

  let header;
  let payload;
  try {
    header = decodeBase64UrlJson(parts[0]);
    payload = decodeBase64UrlJson(parts[1]);
  } catch {
    throw new AuthError(401, 'Malformed Firebase ID token payload.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new AuthError(401, 'Unsupported or missing Firebase ID token key identifier.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new AuthError(401, 'Firebase ID token signing key not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  const signature = decodeBase64UrlBuffer(parts[2]);
  const isValidSig = verifier.verify(certPem, signature);
  if (!isValidSig) {
    throw new AuthError(401, 'Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new AuthError(401, 'Firebase ID token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new AuthError(401, 'Firebase ID token issuer mismatch.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 128) {
    throw new AuthError(401, 'Firebase ID token subject (uid) is invalid.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec - CLOCK_SKEW_SECONDS) {
    throw new AuthError(401, 'Firebase ID token has expired. Please sign in again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + CLOCK_SKEW_SECONDS) {
    throw new AuthError(401, 'Firebase ID token issued-at time is invalid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + CLOCK_SKEW_SECONDS) {
    throw new AuthError(401, 'Firebase ID token auth_time is invalid.');
  }

  return {
    uid: payload.sub.trim(),
    claims: payload,
    idToken,
  };
}

export function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    throw new AuthError(401, 'Please sign in with your EleFit account to continue.');
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AuthError(401, 'Please sign in with your EleFit account to continue.');
  }
  return token;
}

export async function verifyAuthenticatedRequest(req) {
  const token = extractBearerToken(req);
  return verifyFirebaseIdToken(token);
}

/**
 * Checks admin authorization strictly matching production `firestore.rules` `isAdmin()`:
 *   1. Verified token custom claims (`admin === true` or `role in ['admin', 'superAdmin']`), OR
 *   2. Server-to-server read of Firestore `users/{verifiedUid}` using the caller's own
 *      already-verified Bearer ID token, inspecting `isAdmin === true` or `role in ['admin', 'superAdmin']`.
 * Never trusts any frontend-supplied role, userId, or header.
 */
async function checkFirestoreUserIsAdmin(verified) {
  const projectId = getProjectId() || 'demo-elefit-dev';
  const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
  const baseUrl = firestoreEmulatorHost
    ? `${/^https?:\/\//i.test(firestoreEmulatorHost) ? firestoreEmulatorHost : `http://${firestoreEmulatorHost}`}/v1`
    : 'https://firestore.googleapis.com/v1';

  const docUrl = `${baseUrl}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(verified.uid)}`;

  let res;
  try {
    res = await fetch(docUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${verified.idToken}`,
      },
    });
  } catch {
    throw new AuthError(503, 'Unable to verify administrator permissions against Firebase.');
  }

  if (res.status === 404 || res.status === 403 || res.status === 401) {
    return false;
  }
  if (!res.ok) {
    throw new AuthError(503, 'Unable to verify administrator permissions against Firebase.');
  }

  const body = await res.json().catch(() => null);
  const fields = body?.fields;
  if (!fields || typeof fields !== 'object') return false;

  const isAdminFlag = fields.isAdmin?.booleanValue === true;
  const roleVal = fields.role?.stringValue;
  const hasAdminRole = typeof roleVal === 'string' && ADMIN_ROLES.has(roleVal);

  return isAdminFlag || hasAdminRole;
}

function readFirestoreString(fields, key) {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

async function fetchFirestoreDocFields(baseUrl, projectId, docPath, bearerToken) {
  const url = `${baseUrl}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${docPath}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return body?.fields && typeof body.fields === 'object' ? body.fields : null;
  } catch {
    return null;
  }
}

/**
 * Admin-only, read-only lookup of participant full name and email from existing
 * Firebase `users/{uid}` (with `challenges/{challengeId}/participants/{uid}` fallback).
 * Strictly skips anonymous records and never falls back to raw Firebase UIDs.
 */
export async function resolveSubmitterProfilesForAdmin(verifiedAdmin, items) {
  const projectId = getProjectId() || 'demo-elefit-dev';
  const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
  const baseUrl = firestoreEmulatorHost
    ? `${/^https?:\/\//i.test(firestoreEmulatorHost) ? firestoreEmulatorHost : `http://${firestoreEmulatorHost}`}/v1`
    : 'https://firestore.googleapis.com/v1';

  const uniqueKeys = new Map();
  for (const item of items) {
    if (!item || item.isAnonymous || !item.userId) continue;
    const key = `${item.userId}::${item.challengeId || ''}`;
    if (!uniqueKeys.has(key)) {
      uniqueKeys.set(key, { uid: item.userId, challengeId: item.challengeId || '' });
    }
  }

  const profileByKey = new Map();
  await Promise.all(
    Array.from(uniqueKeys.entries()).map(async ([key, { uid, challengeId }]) => {
      const userFields = await fetchFirestoreDocFields(
        baseUrl,
        projectId,
        `users/${encodeURIComponent(uid)}`,
        verifiedAdmin.idToken,
      );

      const firstName = readFirestoreString(userFields, 'firstName');
      const lastName = readFirestoreString(userFields, 'lastName');
      let fullName =
        firstName && lastName
          ? `${firstName} ${lastName}`
          : firstName ||
            readFirestoreString(userFields, 'name') ||
            readFirestoreString(userFields, 'displayName');
      let email =
        readFirestoreString(userFields, 'email') || readFirestoreString(userFields, 'userEmail');

      // Fallback to challenge participant record if users/{uid} is missing name or email
      if ((!fullName || !email) && challengeId) {
        const partFields = await fetchFirestoreDocFields(
          baseUrl,
          projectId,
          `challenges/${encodeURIComponent(challengeId)}/participants/${encodeURIComponent(uid)}`,
          verifiedAdmin.idToken,
        );
        if (!fullName) {
          fullName =
            readFirestoreString(partFields, 'name') ||
            readFirestoreString(partFields, 'displayName');
        }
        if (!email) {
          email =
            readFirestoreString(partFields, 'email') ||
            readFirestoreString(partFields, 'userEmail');
        }
      }

      profileByKey.set(key, {
        submitterName: fullName || null,
        submitterEmail: email || null,
      });
    }),
  );

  return profileByKey;
}

export async function verifyAdminRequest(req) {
  const verified = await verifyAuthenticatedRequest(req);

  const claims = verified.claims || {};
  const hasClaimAdmin =
    claims.admin === true ||
    (typeof claims.role === 'string' && ADMIN_ROLES.has(claims.role));

  if (hasClaimAdmin) {
    return verified;
  }

  const hasDocAdmin = await checkFirestoreUserIsAdmin(verified);
  if (!hasDocAdmin) {
    throw new AuthError(403, 'Administrator authorization is required.');
  }

  return verified;
}
