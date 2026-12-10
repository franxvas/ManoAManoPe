import { supabase } from '@/lib/supabase';

import { trustRpc } from './api';

export type VerificationKind = 'professional' | 'business';
export type DocType = 'cv' | 'certificate' | 'ruc' | 'license' | 'other';

export interface PickedDoc { uri: string; name: string; mimeType: string; type: DocType }
export interface MyVerification {
  id: string;
  kind: VerificationKind;
  status: 'pending' | 'approved' | 'rejected';
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export const MAX_DOCS = 8;
export const MAX_BYTES = 10 * 1024 * 1024;
export const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

/** Nombre seguro para el almacenamiento: sin rutas, sin espacios, con extensión. */
export function safeFileName(name: string): string {
  const last = name.split(/[\\/]/).pop() ?? '';
  const base = last.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^\.+/, '');
  return (base || 'documento').slice(-80);
}

export function validateDoc(doc: { mimeType: string; size?: number | null }): string | null {
  if (!ALLOWED_MIME.includes(doc.mimeType)) return 'Solo se aceptan PDF, JPG, PNG o WebP.';
  if (doc.size && doc.size > MAX_BYTES) return 'Cada archivo puede pesar hasta 10 MB.';
  return null;
}

/** El CV y los certificados son solo para quienes ofrecen servicios: debe existir al menos una publicación de servicio. */
export async function offersServices(): Promise<boolean> {
  if (!supabase) return false;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return false;
  const { count, error } = await supabase.from('listings').select('id', { count: 'exact', head: true })
    .eq('owner_id', auth.user.id).eq('type', 'service');
  return !error && (count ?? 0) > 0;
}

export interface RucResult {
  valid: boolean;
  tipo: 'persona' | 'empresa';
  razon_social: string;
  estado: string;
  condicion: string;
  ruc_hint: string;
  owner_match: boolean;
  message?: string;
}

/** Lo último que respondió SUNAT para esta cuenta (o null si nunca validó un RUC). */
export const myRucCheck = () => trustRpc<{
  ruc_hint: string; razon_social: string; tipo: 'persona' | 'empresa'; estado: string; condicion: string; valid: boolean;
} | null>('my_ruc_check');

/** Consulta el RUC en SUNAT a través de la Edge Function (el token del proveedor nunca está en la app). */
export async function verifyRuc(ruc: string): Promise<RucResult> {
  if (!supabase) throw new Error('Necesitas una sesión real para validar tu RUC.');
  const { data, error } = await supabase.functions.invoke('verify-ruc', { body: { ruc } });
  if (error) {
    let message = 'No pudimos validar el RUC en este momento.';
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch {}
    throw new Error(message);
  }
  return data as RucResult;
}

export const myVerifications = () => trustRpc<MyVerification[]>('my_verification_requests');

/** Sube los archivos a la carpeta privada de la persona y envía la solicitud. */
export async function submitVerification(kind: VerificationKind, message: string, docs: PickedDoc[]) {
  if (!supabase) throw new Error('Necesitas una sesión real para enviar documentos.');
  const { data: auth, error } = await supabase.auth.getUser();
  if (error || !auth.user) throw new Error('Inicia sesión');
  const stamp = Date.now();
  const uploaded: string[] = [];
  try {
    const items: { path: string; type: DocType; name: string }[] = [];
    for (const [i, doc] of docs.entries()) {
      const bytes = await (await fetch(doc.uri)).arrayBuffer();
      if (bytes.byteLength > MAX_BYTES) throw new Error(`${doc.name} supera los 10 MB.`);
      const path = `${auth.user.id}/${stamp}-${i}-${safeFileName(doc.name)}`;
      const { error: upError } = await supabase.storage.from('verification-docs')
        .upload(path, bytes, { contentType: doc.mimeType, upsert: false });
      if (upError) throw new Error(upError.message);
      uploaded.push(path);
      items.push({ path, type: doc.type, name: doc.name });
    }
    await trustRpc('submit_verification_request', { p_kind: kind, p_message: message.trim() || null, p_documents: items });
  } catch (e) {
    // Si el envío falla, no dejamos archivos sueltos en el bucket.
    if (uploaded.length) await supabase.storage.from('verification-docs').remove(uploaded).catch(() => {});
    throw e;
  }
}
