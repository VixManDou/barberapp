-- =====================================================================
-- BARBERSHOP APP - BACKEND SUPABASE
-- Ejecutar completo en: Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

-- Perfiles (extiende auth.users)
CREATE TABLE public.profiles (
  id         UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name  TEXT NOT NULL DEFAULT '',
  phone      TEXT NOT NULL DEFAULT '',
  role       TEXT NOT NULL DEFAULT 'client'
             CHECK (role IN ('client', 'barber', 'admin')),
  created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Barberos
CREATE TABLE public.barbers (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  specialty  TEXT NOT NULL,
  avatar_url TEXT,
  is_active  BOOLEAN DEFAULT true
);

-- Servicios
CREATE TABLE public.services (
  id               SERIAL PRIMARY KEY,
  name             TEXT NOT NULL,
  price            DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  description      TEXT
);

-- Citas
CREATE TABLE public.appointments (
  id               SERIAL PRIMARY KEY,
  user_id          UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  barber_id        INT  NOT NULL REFERENCES public.barbers(id),
  service_id       INT  NOT NULL REFERENCES public.services(id),
  appointment_date TIMESTAMPTZ NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  created_at       TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW())
);

-- Evita doble reserva: un barbero no puede tener 2 citas activas a la misma hora
CREATE UNIQUE INDEX uniq_barber_slot
  ON public.appointments (barber_id, appointment_date)
  WHERE status <> 'cancelled';

CREATE INDEX idx_appointments_user   ON public.appointments (user_id);
CREATE INDEX idx_appointments_barber ON public.appointments (barber_id, appointment_date);

-- ---------------------------------------------------------------------
-- 2. FUNCIONES AUXILIARES
-- ---------------------------------------------------------------------

-- Rol del usuario actual (SECURITY DEFINER evita recursión en las políticas RLS)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() IN ('barber', 'admin'), false);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT COALESCE(public.get_my_role() = 'admin', false);
$$;

-- Crea el perfil automáticamente al registrarse un usuario.
-- El rol SIEMPRE es 'client' (nunca se toma del cliente).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Horarios ocupados de un barbero (los clientes no pueden ver citas ajenas,
-- pero sí necesitan saber qué horas están tomadas). Solo devuelve fechas.
CREATE OR REPLACE FUNCTION public.get_booked_slots(
  p_barber_id INT,
  p_from TIMESTAMPTZ,
  p_to   TIMESTAMPTZ
)
RETURNS TABLE (appointment_date TIMESTAMPTZ)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public
AS $$
  SELECT a.appointment_date
  FROM public.appointments a
  WHERE a.barber_id = p_barber_id
    AND a.status <> 'cancelled'
    AND a.appointment_date >= p_from
    AND a.appointment_date <  p_to;
$$;

-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
ALTER TABLE public.profiles     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.barbers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- ---- profiles ----
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff());

-- El usuario edita su perfil pero NO puede cambiar su propio rol
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.get_my_role());

-- El admin puede editar cualquier perfil (p. ej. promover a barbero)
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---- barbers (catálogo público) ----
CREATE POLICY "barbers_select_all" ON public.barbers
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "barbers_admin_all" ON public.barbers
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---- services (catálogo público) ----
CREATE POLICY "services_select_all" ON public.services
  FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "services_admin_all" ON public.services
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ---- appointments ----
-- Cliente ve las suyas; barberos/admin ven todas
CREATE POLICY "appointments_select" ON public.appointments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff());

-- Cliente solo crea citas propias, en estado 'pending' y a futuro
CREATE POLICY "appointments_insert_own" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND appointment_date > NOW()
  );

-- Cliente solo puede CANCELAR sus propias citas
CREATE POLICY "appointments_cancel_own" ON public.appointments
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND status = 'cancelled');

-- Barberos/admin gestionan cualquier cita (confirmar, cancelar, etc.)
CREATE POLICY "appointments_update_staff" ON public.appointments
  FOR UPDATE TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "appointments_delete_admin" ON public.appointments
  FOR DELETE TO authenticated USING (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. REALTIME (la agenda del barbero se actualiza en vivo)
-- ---------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;

-- ---------------------------------------------------------------------
-- 5. DATOS DE EJEMPLO
-- ---------------------------------------------------------------------
INSERT INTO public.barbers (name, specialty) VALUES
  ('Carlos Ramírez', 'Cortes clásicos y fade'),
  ('Miguel Torres',  'Barba y perfilado'),
  ('Luis Hernández', 'Estilos modernos y color');

INSERT INTO public.services (name, price, duration_minutes, description) VALUES
  ('Corte de cabello',    150.00, 30, 'Corte a tijera o máquina con acabado profesional'),
  ('Arreglo de barba',    100.00, 20, 'Perfilado y recorte de barba con toalla caliente'),
  ('Corte + Barba',       230.00, 50, 'Combo completo de corte y barba'),
  ('Corte infantil',      110.00, 25, 'Para menores de 12 años'),
  ('Tinte / Coloración',  350.00, 60, 'Coloración completa o mechas');

-- =====================================================================
-- 6. CREAR TU PRIMER ADMIN (ejecutar DESPUÉS de registrarte desde la app
--    o desde Authentication > Users > Add user). Reemplaza el correo:
--
-- UPDATE public.profiles SET role = 'admin'
-- WHERE id = (SELECT id FROM auth.users WHERE email = 'tu@correo.com');
-- =====================================================================
