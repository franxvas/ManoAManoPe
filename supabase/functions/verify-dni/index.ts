// Edge Function: verifica la identidad de la persona con su DNI (RENIEC vía Decolecta).
// El token del proveedor vive solo en el servidor (secreto DECOLECTA_TOKEN), nunca en la app.
// No se guarda el número de DNI: solo se marca profiles.verified y verified_at (Ley 29733).
//
// Desplegar:
//   supabase secrets set DECOLECTA_TOKEN=xxxxx
//   supabase functions deploy verify-dni
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const normalize = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter(Boolean);

const hashDni = async (dni: string) => {
  const pepper = Deno.env.get("DNI_HASH_PEPPER") ?? Deno.env.get("SUPABASE_URL") ?? "";
  const bytes = new TextEncoder().encode(`${pepper}:${dni}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};

const DNI_ALREADY_USED_ERROR =
  "Este número de DNI ya se encuentra vinculado a otra cuenta verificada. Solo se permite una cuenta verificada por documento de identidad.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: auth } = await admin.auth.getUser(jwt);
  if (!auth?.user) return json({ error: "Inicia sesión para verificarte" }, 401);

  const { dni, legalName } = await req.json().catch(() => ({ dni: "", legalName: "" }));
  if (!/^\d{8}$/.test(String(dni))) return json({ error: "El DNI debe tener 8 dígitos" }, 400);
  const cleanLegalName = String(legalName ?? "").trim();
  if (cleanLegalName.length < 4) return json({ error: "Ingresa tu nombre completo tal como figura en tu DNI" }, 400);

  const { data: profile } = await admin.from("profiles").select("display_name, verified").eq("id", auth.user.id).single();
  if (profile?.verified) return json({ verified: true });

  const dniHash = await hashDni(String(dni));
  const { data: existingDni } = await admin
    .from("identity_verifications")
    .select("user_id")
    .eq("dni_hash", dniHash)
    .maybeSingle();

  if (existingDni && existingDni.user_id !== auth.user.id) {
    return json({ error: DNI_ALREADY_USED_ERROR }, 409);
  }

  const token = Deno.env.get("DECOLECTA_TOKEN");
  if (!token) return json({ error: "La verificación aún no está configurada en el servidor" }, 503);

  const res = await fetch(`https://api.decolecta.com/v1/reniec/dni?numero=${dni}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 404 || res.status === 422) return json({ error: "No encontramos ese DNI" }, 404);
  if (!res.ok) return json({ error: "El servicio de RENIEC no responde, intenta más tarde" }, 502);
  const person = await res.json();

  // El nombre legal ingresado debe contener el primer nombre y el apellido paterno del DNI.
  const legalWords = new Set(normalize(cleanLegalName));
  const firstName = normalize(person.first_name ?? "")[0];
  const lastName = normalize(person.first_last_name ?? "")[0];
  if (!firstName || !lastName || !legalWords.has(firstName) || !legalWords.has(lastName)) {
    return json({ error: "El nombre legal ingresado no coincide con el registrado en RENIEC para ese DNI." }, 409);
  }

  const now = new Date().toISOString();
  const { error: lockError } = await admin
    .from("identity_verifications")
    .upsert(
      { user_id: auth.user.id, dni_hash: dniHash, legal_name: cleanLegalName, verified_at: now },
      { onConflict: "user_id" },
    );

  if (lockError) {
    if (lockError.code === "23505") return json({ error: DNI_ALREADY_USED_ERROR }, 409);
    return json({ error: "No pudimos registrar la verificación del documento." }, 500);
  }

  const { error } = await admin.from("profiles").update({ verified: true, verified_at: now }).eq("id", auth.user.id);
  if (error) return json({ error: "No pudimos guardar la verificación" }, 500);
  return json({ verified: true });
});
