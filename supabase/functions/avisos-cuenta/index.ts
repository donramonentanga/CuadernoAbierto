// Mi Cuaderno Abierto · avisos por correo de registro y aprobación de cuentas.
// La llama la base de datos cuando se crea una cuenta o cambia su estado.
// Es segura aunque alguien la llame a mano: solo lee el estado REAL en la base de datos
// y nunca envía el mismo aviso dos veces (columnas aviso_registro y aviso_estado).
//
// Secretos que se configuran en Supabase › Edge Functions › Secrets (nunca en el código):
//   AVISOS_GMAIL        cuenta de Gmail que envía los correos
//   AVISOS_GMAIL_CLAVE  contraseña de aplicación de esa cuenta
//   AVISOS_SITIO        (opcional) dirección de la página; por defecto https://micuadernoabierto.com/
// Las funciones de Supabase no permiten los puertos 25 ni 587; por eso se usa el 465.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SMTP_USER = Deno.env.get("AVISOS_GMAIL") ?? "";
const SMTP_PASS = Deno.env.get("AVISOS_GMAIL_CLAVE") ?? "";
const SITIO = Deno.env.get("AVISOS_SITIO") ?? "https://micuadernoabierto.com/";

const db = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function plantilla(titulo: string, cuerpo: string, boton?: string) {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#F2F2F7;padding:24px">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:18px;padding:28px;color:#1D1D1F">
  <p style="margin:0 0 4px;font-weight:700;color:#0071E3">Mi Cuaderno Abierto</p>
  <h1 style="margin:0 0 14px;font-size:22px">${titulo}</h1>
  <div style="font-size:15px;line-height:1.55">${cuerpo}</div>
  ${boton ? `<p style="margin:22px 0 0"><a href="${SITIO}" style="display:inline-block;background:#0071E3;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:12px">${boton}</a></p>` : ""}
  <p style="margin:24px 0 0;font-size:12px;color:#6E6E73">Mensaje automático de Mi Cuaderno Abierto. No responda a este correo.</p></div></div>`;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  let userId = "";
  try { userId = (await req.json())?.user_id ?? ""; } catch { /* cuerpo inválido */ }
  if (!UUID.test(userId)) return new Response("Solicitud inválida", { status: 400 });
  if (!SMTP_USER || !SMTP_PASS) return new Response("Falta configurar el correo", { status: 500 });

  const { data: p, error } = await db.from("perfiles")
    .select("user_id,nombre,correo,estado,revisado,aviso_registro,aviso_estado").eq("user_id", userId).maybeSingle();
  if (error || !p) return new Response("Sin perfil", { status: 404 });

  const mail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  const de = `"Mi Cuaderno Abierto" <${SMTP_USER}>`;
  const hechos: string[] = [];

  // 1) Nueva solicitud: avisar a los administradores (una sola vez)
  if (!p.aviso_registro && p.estado === "pendiente") {
    const { data: ads } = await db.from("administradores").select("user_id");
    const correos: string[] = [];
    for (const a of ads ?? []) {
      const { data } = await db.auth.admin.getUserById(a.user_id);
      if (data?.user?.email) correos.push(data.user.email);
    }
    if (correos.length) {
      await mail.sendMail({ from: de, to: correos.join(","), subject: `Nueva solicitud de acceso: ${p.nombre || p.correo}`,
        html: plantilla("Nueva solicitud de acceso", `<p><b>${esc(p.nombre || "Sin nombre")}</b> (${esc(p.correo)}) creó una cuenta y espera su aprobación.</p><p>Para revisarla, entre a Mi Cuaderno Abierto, toque la tuerca y elija <b>Solicitudes de acceso</b>.</p>`, "Abrir Mi Cuaderno Abierto") });
    }
    await db.from("perfiles").update({ aviso_registro: new Date().toISOString() }).eq("user_id", userId);
    hechos.push("registro");
  }

  // 2) Decisión del administrador: avisar a la persona (una vez por cada decisión)
  if (p.revisado && (p.estado === "aprobado" || p.estado === "rechazado") && p.aviso_estado !== p.estado && p.correo) {
    const ok = p.estado === "aprobado";
    const nom = esc((p.nombre || "").split(" ")[0]);
    await mail.sendMail({ from: de, to: p.correo,
      subject: ok ? "Su cuenta de Mi Cuaderno Abierto fue aprobada" : "Su solicitud en Mi Cuaderno Abierto no fue aprobada",
      html: ok
        ? plantilla("¡Su cuenta fue aprobada!", `<p>${nom ? "Hola, " + nom + ". " : ""}Ya puede usar Mi Cuaderno Abierto. Inicie sesión con su correo y la contraseña que creó.</p>`, "Iniciar sesión")
        : plantilla("Solicitud no aprobada", `<p>${nom ? "Hola, " + nom + ". " : ""}Su solicitud para usar Mi Cuaderno Abierto no fue aprobada. Si cree que es un error, comuníquese con el responsable de la plataforma.</p>`) });
    await db.from("perfiles").update({ aviso_estado: p.estado }).eq("user_id", userId);
    hechos.push(p.estado);
  }

  return new Response(JSON.stringify({ ok: true, enviados: hechos }), { headers: { "Content-Type": "application/json" } });
});
