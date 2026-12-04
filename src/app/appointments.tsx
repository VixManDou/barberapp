import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { confirmAction, notify } from '../lib/dialog';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import Screen from '../lib/Screen';
import { s, colors, fmtDay, fmtHour } from '../lib/ui';
import type { Appointment } from '../lib/types';
import { track } from '../lib/monitor';

const LABEL = { pending: 'Pendiente', confirmed: 'Confirmada', cancelled: 'Cancelada' } as const;
const COLOR = { pending: '#e0a800', confirmed: colors.ok, cancelled: colors.danger } as const;
const HISTORY_DAYS = 30;   // citas pasadas que se muestran
const MAX_ROWS = 100;      // límite de filas por consulta

export default function Appointments() {
  const { profile } = useAuth();
  const isStaff = profile?.role === 'barber' || profile?.role === 'admin';
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // RLS decide qué filas llegan: el cliente solo las suyas, el staff todas.
  // Solo citas de los últimos 30 días en adelante y como máximo 100 filas,
  // para que la consulta no crezca con todo el historial.
  const load = useCallback(async () => {
    const since = new Date(); since.setDate(since.getDate() - HISTORY_DAYS); since.setHours(0, 0, 0, 0);
    const { data, error } = await track('appointments:list', supabase.from('appointments')
      .select('id,user_id,barber_id,service_id,appointment_date,status,barbers(name),services(name,price),profiles(full_name,phone)')
      .gte('appointment_date', since.toISOString())
      .order('appointment_date', { ascending: true })
      .limit(MAX_ROWS));
    if (error) setError('No se pudieron cargar las citas. Revisa tu conexión.');
    else { setError(null); setItems(data as unknown as Appointment[]); }
    setLoading(false);
  }, []);

  // Antes, al cambiar una cita se recargaba la lista dos veces (después del update y otra vez
  // por el evento de tiempo real). Ahora las recargas que llegan juntas se agrupan en una sola.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleLoad = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(load, 400);
  }, [load]);

  useEffect(() => {
    load();
    const ch = supabase.channel('appointments-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, scheduleLoad)
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(ch);
    };
  }, [load, scheduleLoad]);

  const setStatus = async (id: number, status: 'confirmed' | 'cancelled') => {
    const { error } = await track('appointments:update', supabase.from('appointments').update({ status }).eq('id', id));
    if (error) return notify('Error', 'No se pudo actualizar la cita: ' + error.message);
    // Se actualiza la tarjeta al instante y se sincroniza con una sola recarga.
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    scheduleLoad();
  };
  const askCancel = (id: number) =>
    confirmAction('Cancelar cita', '¿Seguro que deseas cancelarla?', 'Sí, cancelar', () => setStatus(id, 'cancelled'));

  if (loading) return <View style={[s.screen, { justifyContent: 'center' }]}><ActivityIndicator color={colors.primary} /></View>;

  return (
    <Screen>
      <Text style={s.muted}>{isStaff ? 'Todas las citas de la barbería' : 'Tus citas'} (desde hace {HISTORY_DAYS} días)</Text>
      {error && <Text style={s.error}>{error}</Text>}
      {!error && items.length === 0 && <Text style={s.muted}>No hay citas todavía.</Text>}
      {items.map((a) => {
        const d = new Date(a.appointment_date);
        return (
          <View key={a.id} style={s.card}>
            <Text style={s.text}>{a.services?.name} — {a.barbers?.name}</Text>
            <Text style={s.muted}>{fmtDay(d)} · {fmtHour(d)}</Text>
            {isStaff && <Text style={s.muted}>Cliente: {a.profiles?.full_name} ({a.profiles?.phone})</Text>}
            <Text style={{ color: COLOR[a.status], fontWeight: '600' }}>{LABEL[a.status]}</Text>
            {a.status !== 'cancelled' && (
              <View style={[s.row, { marginTop: 8 }]}>
                {isStaff && a.status === 'pending' && (
                  <TouchableOpacity style={s.chip} onPress={() => setStatus(a.id, 'confirmed')}><Text style={{ color: colors.ok }}>Confirmar</Text></TouchableOpacity>)}
                <TouchableOpacity style={s.chip} onPress={() => askCancel(a.id)}><Text style={{ color: colors.danger }}>Cancelar</Text></TouchableOpacity>
              </View>)}
          </View>
        );
      })}
    </Screen>
  );
}
