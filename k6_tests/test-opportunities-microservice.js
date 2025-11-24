import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Métricas personalizadas
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');

// Configuración de la prueba
// 1200 req/m = 20 req/s
export const options = {
  stages: [
    { duration: '15s', target: 15 },  // Ramp-up a 15 VUs
    { duration: '1m', target: 30 },   // Alcanzar 30 VUs para >1200 req/m
    { duration: '30s', target: 30 },   // Mantener carga
    { duration: '15s', target: 0 },   // Ramp-down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<300'], // RNF 1: p95 < 300ms
    'errors': ['rate<0.05'],             // < 5% errores
    'response_time': ['p(95)<300'],
  },
};

// Configuración
const BASE_URL = 'http://localhost:3000'; // API Gateway local
const API_KEY = 'joav4dluffdm56zkmz40md';

// Token JWT válido (obtenido mediante login)
const JWT_TOKEN = __ENV.JWT_TOKEN || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImRlZmF1bHQta2V5In0.eyJpZFVzZXIiOiI5Zjc1ZWI4Mi04OTAxLTRlOTgtOGVjMy02M2IxNGE4MzhiY2UiLCJyb2xlIjoibWVtYmVyIiwiaWF0IjoxNzY0MDE5MDExLCJleHAiOjE3NjQwMjI2MTF9.cLqPIsn9tDfs6SuGxo_dAw-uvJZbCJpxsYAKsbC9hVk';

const stages = ['Preparación', 'Presentación', 'Negociación', 'Venta', 'No Venta'];

export default function () {
  const params = {
    headers: {
      'x-api-key': API_KEY,
      'Authorization': `Bearer ${JWT_TOKEN}`,
      'Content-Type': 'application/json',
    },
  };

  // Test 1: GET /opportunities (listar oportunidades)
  const listResponse = http.get(`${BASE_URL}/opportunities`, params);
  responseTime.add(listResponse.timings.duration);

  const listCheck = check(listResponse, {
    'GET /opportunities - status 200': (r) => r.status === 200,
    'GET /opportunities - responde <300ms': (r) => r.timings.duration < 300,
    'GET /opportunities - retorna array': (r) => {
      try {
        return Array.isArray(JSON.parse(r.body));
      } catch (e) {
        return false;
      }
    },
  });

  errorRate.add(!listCheck);

  sleep(0.3); // Pequeña pausa

  // Test 2: GET /opportunities/:id (obtener una oportunidad específica)
  // Obtener ID de la primera oportunidad de la lista
  let opportunityId = null;
  try {
    const opportunities = JSON.parse(listResponse.body);
    if (opportunities.length > 0) {
      opportunityId = opportunities[Math.floor(Math.random() * Math.min(opportunities.length, 10))].id;
    }
  } catch (e) {
    // Si falla, usar un ID de prueba conocido
    opportunityId = 'test-opp-id';
  }

  if (opportunityId) {
    const getResponse = http.get(`${BASE_URL}/opportunities/${opportunityId}`, params);
    responseTime.add(getResponse.timings.duration);

    const getCheck = check(getResponse, {
      'GET /opportunities/:id - status 200 o 404': (r) => r.status === 200 || r.status === 404,
      'GET /opportunities/:id - responde <300ms': (r) => r.timings.duration < 300,
    });

    errorRate.add(!getCheck);
  }

  sleep(0.5);
}

export function setup() {
  console.log('=== Prueba de Carga - Opportunity Service ===');
  console.log(`Base URL: ${BASE_URL}`);
  console.log('Endpoints: GET /opportunities, GET /opportunities/:id');
  console.log('NOTA: Asegúrate de tener JWT_TOKEN válido en variables de entorno');
}

export function handleSummary(data) {
  const p95 = data.metrics.http_req_duration.values['p(95)'];
  const cumple = p95 < 300;
  const reqCount = data.metrics.http_reqs.values.count;
  const duration = data.state.testRunDurationMs / 1000;
  const reqPerMin = (reqCount / duration) * 60;

  let summary = '\n';
  summary += '=== Resumen - Opportunity Service ===\n\n';
  summary += `Duración: ${duration.toFixed(0)}s\n`;
  summary += `Requests totales: ${reqCount}\n`;
  summary += `Requests/min: ${reqPerMin.toFixed(0)}\n`;
  summary += `VUs máximos: ${data.metrics.vus_max.values.max}\n\n`;
  summary += '--- Performance ---\n';
  summary += `p95: ${p95.toFixed(2)}ms\n`;
  summary += `avg: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
  summary += `min: ${data.metrics.http_req_duration.values.min.toFixed(2)}ms\n`;
  summary += `max: ${data.metrics.http_req_duration.values.max.toFixed(2)}ms\n\n`;
  summary += `RNF 1: ${cumple ? '✓ CUMPLE' : '✗ NO CUMPLE'} (p95 < 300ms)\n`;
  
  if (data.metrics.errors) {
    summary += `Tasa de errores: ${(data.metrics.errors.values.rate * 100).toFixed(2)}%\n`;
  }

  return { 'stdout': summary };
}
