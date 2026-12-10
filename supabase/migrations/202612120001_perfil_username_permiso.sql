-- Permite que cada persona cambie su propio nombre de usuario (@) desde "Editar perfil".
-- La columna username no estaba en la lista de columnas actualizables de profiles
-- (ver 202610280003_completed_reviews.sql), por eso guardar el perfil con un usuario fallaba.
-- La política RLS de "solo tu propia fila" sigue igual, y el índice único profiles_username_uidx
-- sigue evitando nombres repetidos (la app muestra "Ese nombre de usuario ya está en uso").
grant update (username) on public.profiles to authenticated;
