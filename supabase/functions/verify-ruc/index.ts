// Edge Function: valida un RUC contra SUNAT (vía Decolecta) para la verificación de negocio.
// El token vive solo en el servidor (secreto DECOLECTA_TOKEN), nunca en la app.
//
// Reglas:
//  * El RUC debe tener formato y dígito verificador válidos.
//  * Solo cuenta como válido si SUNAT lo muestra ACTIVO y HABIDO.
//  * RUC 10 (persona natural): contiene el DNI del titular; debe coincidir con el DNI que esta cuenta
//    ya verificó con RENIEC. Así se prueba que el RUC es de la misma persona.
//  * RUC 20 (empresa): no hay forma automática de probar la titularidad; un administrador lo revisa
//    con los documentos que adjunte la persona.
//  * No se guarda el RUC 10 en claro (lleva el DNI): solo su hash y una pista "10*****34".
//
// Desplegar:
//   supabase secrets set DECOLECTA_TOKEN=xxxxx
//   supabase functions deploy verify-ruc
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const sha256 = async (text: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};
const pepper = () => Deno.env.get("DNI_HASH_PEPPER") ?? Deno.env.get("SUPABASE_URL") ?? "";
// Mismo cálculo que verify-dni, para poder comparar con identity_verifications.dni_hash.
const hashDni = (dni: string) => sha256(`${pepper()}:${dni}`);
const hashRuc = (ruc: string) => sha256(`${pepper()}:ruc:${ruc}`);

// Dígito verificador del RUC (módulo 11 de SUNAT).
export function isValidRuc(ruc: string): boolean {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(ruc[i]), 0);
  const rest = 11 - (sum % 11);
  const check = rest === 10 ? 0 : rest === 11 ? 1 : rest;
  return check === Number(ruc[10]);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: auth } = await admin.auth.getUser(jwt);
  if (!auth?.user) return json({ error: "Inicia sesión para validar tu RUC" }, 401);
  const userId = auth.user.id;

  const { ruc: rawRuc } = await req.json().catch(() => ({ ruc: "" }));
  const ruc = String(rawRuc ?? "").replace(/\s/g, "");
  if (!/^\d{11}$/.test(ruc)) return json({ error: "El RUC debe tener 11 dígitos" }, 400);
  if (!isValidRuc(ruc)) return json({ error: "El RUC no es válido. Revisa los números." }, 400);

  // Freno al abuso de la API de pago: una consulta cada 30 segundos por cuenta.
  const { data: previous } = await admin.from("business_ruc").select("checked_at").eq("user_id", userId).maybeSingle();
  if (previous && Date.now() - new Date(previous.checked_at).getTime() < 30_000) {
    return json({ error: "Espera unos segundos antes de volver a consultar." }, 429);
  }

  const token = Deno.env.get("DECOLECTA_TOKEN");
  if (!token) return json({ error: "La validación de RUC aún no está configurada en el servidor" }, 503);

  const res = await fetch(`https://api.decolecta.com/v1/sunat/ruc?numero=${ruc}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (res.status === 404 || res.status === 422) return json({ error: "SUNAT no encontró ese RUC" }, 404);
  if (!res.ok) return json({ error: "El servicio de SUNAT no responde, intenta más tarde" }, 502);
  const data = await res.json();

  const estado = String(data.estado ?? "").trim().toUpperCase();
  const condicion = String(data.condicion ?? "").trim().toUpperCase();
  const razonSocial = String(data.razon_social ?? "").trim();
  if (!estado || !condicion || !razonSocial) return json({ error: "SUNAT devolvió datos incompletos" }, 502);

  const tipo = ruc.startsWith("20") ? "empresa" : "persona";
  let ownerMatch = false;
  if (tipo === "persona") {
    // Los dígitos 3 a 10 del RUC 10 son el DNI del titular.
    const { data: identity } = await admin.from("identity_verifications").select("dni_hash").eq("user_id", userId).maybeSingle();
    ownerMatch = Boolean(identity) && identity!.dni_hash === (await hashDni(ruc.slice(2, 10)));
    if (!ownerMatch) {
      return json({
        error: identity
          ? "Este RUC no corresponde al DNI que verificaste en tu cuenta."
          : "Para validar un RUC de persona natural primero verifica tu identidad con tu DNI.",
      }, 409);
    }
  }

  const hint = tipo === "empresa" ? ruc : `${ruc.slice(0, 2)}*******${ruc.slice(-2)}`;
  const { error } = await admin.from("business_ruc").upsert({
    user_id: userId,
    ruc_hash: await hashRuc(ruc),
    ruc_hint: hint,
    razon_social: razonSocial,
    tipo,
    estado,
    condicion,
    direccion: data.direccion ? String(data.direccion).trim() : null,
    owner_match: ownerMatch,
    checked_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) return json({ error: "No pudimos guardar la validación del RUC" }, 500);

  const valid = estado === "ACTIVO" && condicion === "HABIDO";
  return json({
    valid, tipo, razon_social: razonSocial, estado, condicion, ruc_hint: hint, owner_match: ownerMatch,
    message: valid ? undefined : `Tu RUC figura ${estado} / ${condicion}. Debe estar ACTIVO y HABIDO para verificar tu negocio.`,
  });
});
