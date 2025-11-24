import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');

export const options = {
  stages: [
    { duration: '15s', target: 15 },
    { duration: '1m', target: 30 },
    { duration: '30s', target: 30 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    'http_req_duration': ['p(95)<300'],
    'errors': ['rate<0.05'],  // < 5% errores
    'response_time': ['p(95)<300'],
  },
};

const BASE_URL = 'http://localhost:3000';
const API_KEY = 'joav4dluffdm56zkmz40md';
const JWT_TOKEN = __ENV.JWT_TOKEN || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImRlZmF1bHQta2V5In0.eyJpZFVzZXIiOiI5Zjc1ZWI4Mi04OTAxLTRlOTgtOGVjMy02M2IxNGE4MzhiY2UiLCJyb2xlIjoibWVtYmVyIiwiaWF0IjoxNzY0MDE5MDExLCJleHAiOjE3NjQwMjI2MTF9.cLqPIsn9tDfs6SuGxo_dAw-uvJZbCJpxsYAKsbC9hVk';

export default function () {
  const params = {
    headers: {
      'x-api-key': API_KEY,
      'Authorization': `Bearer ${JWT_TOKEN}`,
      'Content-Type': 'application/json',
    },
  };

  // Test: GET /accounts (listar cuentas)
  const listResponse = http.get(`${BASE_URL}/accounts`, params);
  responseTime.add(listResponse.timings.duration);

  const listCheck = check(listResponse, {
    'GET /accounts - status 200': (r) => r.status === 200,
    'GET /accounts - responde <300ms': (r) => r.timings.duration < 300,
    'GET /accounts - retorna array': (r) => {
      try {
        return Array.isArray(JSON.parse(r.body));
      } catch (e) {
        return false;
      }
    },
  });

  errorRate.add(!listCheck);

  sleep(0.3);

  // Test: GET /accounts/:id
  let accountId = null;
  try {
    const accounts = JSON.parse(listResponse.body);
    if (accounts.length > 0) {
      accountId = accounts[Math.floor(Math.random() * Math.min(accounts.length, 10))].id;
    }
  } catch (e) {
    accountId = 'test-account-id';
  }

  if (accountId) {
    const getResponse = http.get(`${BASE_URL}/accounts/${accountId}`, params);
    responseTime.add(getResponse.timings.duration);

    const getCheck = check(getResponse, {
      'GET /accounts/:id - status 200 o 404': (r) => r.status === 200 || r.status === 404,
      'GET /accounts/:id - responde <300ms': (r) => r.timings.duration < 300,
    });

    errorRate.add(!getCheck);
  }

  sleep(0.5);
}

export function setup() {
  console.log('=== Prueba de Carga - Account Service ===');
  console.log(`Base URL: ${BASE_URL}`);
}

export function handleSummary(data) {
  const p95 = data.metrics.http_req_duration.values['p(95)'];
  const cumple = p95 < 300;
  const reqCount = data.metrics.http_reqs.values.count;
  const duration = data.state.testRunDurationMs / 1000;
  const reqPerMin = (reqCount / duration) * 60;

  let summary = '\n';
  summary += '=== Resumen - Account Service ===\n\n';
  summary += `Duración: ${duration.toFixed(0)}s\n`;
  summary += `Requests totales: ${reqCount}\n`;
  summary += `Requests/min: ${reqPerMin.toFixed(0)}\n\n`;
  summary += `p95: ${p95.toFixed(2)}ms\n`;
  summary += `avg: ${data.metrics.http_req_duration.values.avg.toFixed(2)}ms\n\n`;
  summary += `RNF 1: ${cumple ? '✓ CUMPLE' : '✗ NO CUMPLE'}\n`;

  return { 'stdout': summary };
}
