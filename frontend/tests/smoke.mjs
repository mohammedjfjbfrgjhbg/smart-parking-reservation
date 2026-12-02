/**
 * Test de fumée frontend → backend (contrat JSON réel).
 * Prérequis : backend démarré sur http://localhost:5000 et base seedée.
 * Usage : npm run test:smoke
 *
 * Les identifiants admin ne sont jamais codés en dur : ils sont lus depuis
 * SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD ou depuis backend/.env.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

function loadEnv(file) {
  try {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (process.env[key]) continue;
      process.env[key] = rawValue.replace(/^["']|["']$/g, '');
    }
  } catch {
    // Fichier absent : les variables SMOKE_* restent la seule source.
  }
}

loadEnv(resolve(here, '../../backend/.env'));

const BASE = process.env.SMOKE_API_URL || 'http://localhost:5000/api';

let passed = 0;
let failed = 0;

function check(label, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`✔ ${label}`);
  } else {
    failed += 1;
    console.error(`✖ ${label}${extra ? ` — ${extra}` : ''}`);
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

function futureSlot({ daysAhead = 3, hour = 10 } = {}) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  const iso = date.toISOString().slice(0, 10);
  return { date: iso, startTime: `${String(hour).padStart(2, '0')}:00` };
}

const health = await request('/health');
check('GET /health → 200 connected', health.status === 200 && health.body?.data?.status === 'connected');

const login = await request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email: 'yassine@smartparking.demo', password: 'Demo1234!' }),
});
check('POST /auth/login (compte démo) → 200 + JWT', login.status === 200 && Boolean(login.body?.data?.token));
const token = login.body?.data?.token;
const auth = { Authorization: `Bearer ${token}` };

const parkings = await request('/parkings');
check('GET /parkings → liste non vide', parkings.status === 200 && parkings.body?.data?.length > 0);
const parking = parkings.body?.data?.[0];
check('Contrat parking (id, totalSpots, availableNow)', Boolean(parking?.id) && Number.isFinite(parking?.totalSpots) && Number.isFinite(parking?.availableNow));

const slot = futureSlot();
const availability = await request(`/parkings/${parking.id}/availability?date=${slot.date}&startTime=11:00`);
check('GET /availability → 200 + grille de places', availability.status === 200 && Array.isArray(availability.body?.data?.spots));
const freeSpot = availability.body?.data?.spots?.find((spot) => spot.status === 'available');
check('Au moins une place libre pour le créneau', Boolean(freeSpot));

if (freeSpot) {
  const created = await request('/reservations', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ parkingSpotId: freeSpot.id, date: slot.date, startTime: '11:00' }),
  });
  check('POST /reservations → 201 confirmée', created.status === 201 && created.body?.data?.reservation?.status === 'confirmed');

  const duplicate = await request('/reservations', {
    method: 'POST',
    headers: auth,
    body: JSON.stringify({ parkingSpotId: freeSpot.id, date: slot.date, startTime: '11:00' }),
  });
  check('Double réservation → 409 SLOT_ALREADY_BOOKED', duplicate.status === 409 && duplicate.body?.code === 'SLOT_ALREADY_BOOKED');

  if (created.status === 201) {
    const id = created.body.data.reservation.id;
    const cancelled = await request(`/reservations/${id}/cancel`, { method: 'PATCH', headers: auth });
    check('PATCH /reservations/:id/cancel → 200 annulée', cancelled.status === 200 && cancelled.body?.data?.reservation?.status === 'cancelled');

    const after = await request(`/parkings/${parking.id}/availability?date=${slot.date}&startTime=11:00`);
    const spotAfter = after.body?.data?.spots?.find((spot) => spot.id === freeSpot.id);
    check('Créneau libéré après annulation', spotAfter?.status === 'available');
  }
}

const mine = await request('/reservations/me', { headers: auth });
check('GET /reservations/me → tableau', mine.status === 200 && Array.isArray(mine.body?.data));

const adminEmail = process.env.SMOKE_ADMIN_EMAIL || process.env.ADMIN_EMAIL;
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;

if (adminEmail && adminPassword) {
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  check('Connexion admin (identifiants du backend) → 200', adminLogin.status === 200);
} else {
  console.log('⏭ Connexion admin ignorée : définir SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD.');
}

const forbidden = await request('/statistics', { headers: auth });
check('GET /statistics sans rôle admin → 403', forbidden.status === 403);

console.log(`\n${passed} réussi(s), ${failed} échec(s)`);
process.exitCode = failed ? 1 : 0;
