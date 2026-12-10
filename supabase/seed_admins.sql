-- Asigna el rol de administrador a las dos cuentas del panel.
-- Ejecutar DESPUÉS de aplicar la migración 202612090001 y cuando ambas personas ya tengan cuenta
-- (se registran en la app o se crean en Authentication > Users). Es seguro repetirlo.
--
-- Los administradores NUNCA se crean desde la app ni desde el panel: solo con este script.
insert into public.admin_users (user_id, handle)
select u.id, v.handle
  from (values
    ('7150174722@untrm.edu.pe', 'galocadmin'),
    ('7152900731@untrm.edu.pe', 'billyadmin')
  ) as v(email, handle)
  join auth.users u on lower(u.email) = lower(v.email)
on conflict (user_id) do update set handle = excluded.handle;

-- Comprobación: debe devolver 2 filas.
select a.handle, u.email from public.admin_users a join auth.users u on u.id = a.user_id;
