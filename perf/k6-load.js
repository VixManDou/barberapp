// Prueba de carga de BarberApp con k6.
// Simula usuarios que abren la app y consultan el catálogo de servicios y barberos.
//
// Local:   k6 run -e SUPABASE_URL=... -e SUPABASE_KEY=... perf/k6-load.js
// GitHub:  workflow "Pruebas de rendimiento" (perf.yml)
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

const SITE_URL = __ENV.SITE_URL || 'https://vixmandou.github.io/barberapp/';
const SUPABASE_URL = __ENV.SUPABASE_URL;
const SUPABASE_KEY = __ENV.SUPABASE_KEY;
const LABEL = __ENV.LABEL || 'prueba';

export const options = {
  // 0 → 10 usuarios, se mantiene en 20 y baja a 0 (≈ 2 minutos en total)
  stages: [
    { duration: '30s', target: 10 },
    { duration: '1m', target: 20 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],          // menos de 1 % de errores
    http_req_duration: ['p(95)<1000'],       // 95 % de solicitudes en menos de 1 s
    'http_req_duration{tipo:sitio}': ['p(95)<800'],
    'http_req_duration{tipo:api}': ['p(95)<1000'],
  },
};

const apiHeaders = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };

export default function () {
  group('Abrir la app', () => {
    const res = http.get(SITE_URL, { tags: { tipo: 'sitio', nombre: 'index' } });
    check(res, { 'sitio responde 200': (r) => r.status === 200 });
  });

  if (SUPABASE_URL && SUPABASE_KEY) {
    group('Consultar catálogo', () => {
      const responses = http.batch([
        ['GET', `${SUPABASE_URL}/rest/v1/services?select=*&order=id`, null,
          { headers: apiHeaders, tags: { tipo: 'api', nombre: 'services' } }],
        ['GET', `${SUPABASE_URL}/rest/v1/barbers?select=*&is_active=eq.true&order=id`, null,
          { headers: apiHeaders, tags: { tipo: 'api', nombre: 'barbers' } }],
      ]);
      check(responses[0], { 'services responde 200': (r) => r.status === 200 });
      check(responses[1], { 'barbers responde 200': (r) => r.status === 200 });
    });
  }

  sleep(1);
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: false }),
    [`perf/results/k6-${LABEL}.json`]: JSON.stringify(data, null, 2),
  };
}
