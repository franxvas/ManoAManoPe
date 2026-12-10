import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export interface Person {
  id: string;
  display_name: string;
  avatar_url: string | null;
  phone: string | null;
}

export interface RentalPost {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  zone: string;
  price: number;
  unit: string;
  deposit: number;
  photos: string[];
  starts_at: string;
  ends_at: string;
}

/** "S/ 45 por día" — el precio siempre visible, con su unidad. */
export function rentalPrice(post: Pick<RentalPost, 'price' | 'unit'>) {
  return `S/ ${post.price} por ${post.unit === 'dia' ? 'día' : 'hora'}`;
}

/** Nombre, foto y teléfono (los perfiles son de lectura pública) de las personas indicadas. */
export async function fetchPeople(ids: string[]): Promise<Record<string, Person>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!supabase || unique.length === 0) return {};
  const { data, error } = await supabase.from('profiles').select('id,display_name,avatar_url,phone').in('id', unique);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((p) => [p.id, p as Person]));
}

/** Número para abrir WhatsApp: solo dígitos, con el 51 de Perú si falta. */
export function whatsappNumber(phone: string | null | undefined) {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 9) return null;
  return digits.length === 9 ? `51${digits}` : digits;
}

/** Alquileres vigentes para el inicio, con el dueño de cada uno. */
export function useRentals() {
  return useQuery({
    queryKey: ['rentals-home'],
    queryFn: async () => {
      if (!supabase) return { posts: [] as RentalPost[], people: {} as Record<string, Person> };
      const { data, error } = await supabase
        .from('resource_posts')
        .select('*')
        .eq('kind', 'rental')
        .gt('ends_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      const posts = (data ?? []) as RentalPost[];
      return { posts, people: await fetchPeople(posts.map((p) => p.owner_id)) };
    },
  });
}
