import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { mark, now, track } from './monitor';
import type { Barber, Service } from './types';

// Caché del catálogo (servicios y barberos).
// Antes: Inicio pedía los servicios y Reservar volvía a pedir servicios + barberos cada vez
// que se abría. El catálogo casi no cambia, así que ahora se pide una vez y se reutiliza
// durante 5 minutos (memoria + almacenamiento local). Si no hay conexión se usa la última copia.

export type Catalog = { services: Service[]; barbers: Barber[]; fetchedAt: number };

const KEY = 'barberapp:catalog:v1';
const TTL_MS = 5 * 60 * 1000;

let memory: Catalog | null = null;
let inflight: Promise<Catalog> | null = null;

const isFresh = (c: Catalog | null): c is Catalog => !!c && Date.now() - c.fetchedAt < TTL_MS;

async function readStored(): Promise<Catalog | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Catalog) : null;
  } catch {
    return null;
  }
}

async function fetchCatalog(): Promise<Catalog> {
  // Ambas consultas en paralelo
  const [sv, br] = await Promise.all([
    track('catalog:services', supabase.from('services').select('*').order('id')),
    track('catalog:barbers', supabase.from('barbers').select('*').eq('is_active', true).order('id')),
  ]);
  if (sv.error || br.error) throw new Error(sv.error?.message ?? br.error?.message ?? 'Error al cargar el catálogo');
  const catalog: Catalog = { services: sv.data as Service[], barbers: br.data as Barber[], fetchedAt: Date.now() };
  memory = catalog;
  AsyncStorage.setItem(KEY, JSON.stringify(catalog)).catch(() => {});
  return catalog;
}

export async function getCatalog(opts: { force?: boolean } = {}): Promise<Catalog> {
  const t0 = now();
  if (!opts.force) {
    if (isFresh(memory)) {
      mark('catalog:cache-memoria', now() - t0);
      return memory;
    }
    if (!memory) {
      const stored = await readStored();
      if (stored) memory = stored;
      if (isFresh(stored)) {
        mark('catalog:cache-local', now() - t0);
        return stored;
      }
    }
  }
  // Si dos pantallas lo piden a la vez, se comparte la misma solicitud.
  inflight ??= fetchCatalog().finally(() => { inflight = null; });
  try {
    return await inflight;
  } catch (e) {
    if (memory) {
      mark('catalog:cache-vencida', now() - t0, true, 'sin conexión, se usa la última copia');
      return memory;
    }
    throw e;
  }
}
