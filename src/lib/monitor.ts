import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Monitoreo ligero dentro de la app:
// - Mide el tiempo de cada consulta a Supabase / API remota y de cada pantalla.
// - Registra errores (incluidos los no controlados en el navegador).
// - Todo se escribe en la consola con el prefijo [BarberApp] para verlo en Chrome DevTools.
// - En la consola del navegador: barberMetrics.summary() muestra una tabla con promedios y p95.

export type Metric = { name: string; ms: number; ok: boolean; at: string; detail?: string };

const TAG = '[BarberApp]';
const MAX = 300;
const metrics: Metric[] = [];
const perf = (globalThis as unknown as { performance?: { now(): number; getEntriesByType?(t: string): any[] } }).performance;

export const APP_VERSION = Constants.expoConfig?.version ?? 'dev';
export const now = () => (perf ? perf.now() : Date.now());

export function mark(name: string, ms: number, ok = true, detail?: string) {
  const m: Metric = { name, ms: Math.round(ms), ok, at: new Date().toISOString(), detail };
  metrics.push(m);
  if (metrics.length > MAX) metrics.shift();
  const line = `${TAG}[${ok ? 'ok' : 'error'}] ${name} ${m.ms} ms${detail ? ` · ${detail}` : ''}`;
  if (ok) console.log(line);
  else console.warn(line);
}

/** Mide una operación asíncrona. Si el resultado trae { error } (estilo Supabase) se registra como fallo. */
export async function track<T>(name: string, op: PromiseLike<T> | (() => PromiseLike<T>)): Promise<T> {
  const t0 = now();
  try {
    const res = await (typeof op === 'function' ? op() : op);
    const err = (res as { error?: { message?: string } | null } | null | undefined)?.error;
    mark(name, now() - t0, !err, err?.message);
    return res;
  } catch (e) {
    mark(name, now() - t0, false, e instanceof Error ? e.message : String(e));
    throw e;
  }
}

export function logError(source: string, e: unknown) {
  mark(`error:${source}`, 0, false, e instanceof Error ? e.message : String(e));
}

function summary() {
  const groups: Record<string, number[]> = {};
  const errors: Record<string, number> = {};
  for (const m of metrics) {
    (groups[m.name] ??= []).push(m.ms);
    if (!m.ok) errors[m.name] = (errors[m.name] ?? 0) + 1;
  }
  const rows = Object.entries(groups).map(([name, list]) => {
    const sorted = [...list].sort((a, b) => a - b);
    const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
    return {
      operacion: name,
      llamadas: list.length,
      promedio_ms: Math.round(list.reduce((a, b) => a + b, 0) / list.length),
      p95_ms: p95,
      max_ms: sorted[sorted.length - 1],
      errores: errors[name] ?? 0,
    };
  });
  console.table(rows);
  return rows;
}

let started = false;
export function initMonitoring() {
  if (started) return;
  started = true;
  console.log(`${TAG} v${APP_VERSION} iniciada en ${Platform.OS}`);

  (globalThis as any).barberMetrics = { list: () => metrics.slice(), summary, version: APP_VERSION };

  if (Platform.OS !== 'web') return;
  const w = globalThis as any;
  w.addEventListener?.('error', (ev: any) => logError('window', ev?.error ?? ev?.message));
  w.addEventListener?.('unhandledrejection', (ev: any) => logError('promise', ev?.reason));

  // Tiempos de carga de la página (Navigation Timing API).
  const reportLoad = () => {
    const nav = perf?.getEntriesByType?.('navigation')?.[0];
    if (!nav) return;
    mark('page:ttfb', nav.responseStart);
    mark('page:domContentLoaded', nav.domContentLoadedEventEnd);
    mark('page:load', nav.loadEventEnd);
  };
  if (w.document?.readyState === 'complete') setTimeout(reportLoad, 0);
  else w.addEventListener?.('load', () => setTimeout(reportLoad, 0));
}
