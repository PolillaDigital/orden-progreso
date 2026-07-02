// GET  /api/perfil   -> devuelve el perfil o null si no existe (primer uso)
// POST /api/perfil   -> crea o actualiza el perfil (upsert)

export async function onRequestGet(context) {
  const { env } = context;
  const row = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  if (!row) return Response.json(null);

  return Response.json({
    ingresoMensual: row.ingreso_mensual,
    metaAhorro: row.meta_ahorro,
    categoriasGasto: JSON.parse(row.categorias_gasto),
    categoriasIngreso: JSON.parse(row.categorias_ingreso),
    notifNotifiedMonth: row.notif_notified_month
  });
}

export async function onRequestPost(context) {
  const { env, request } = context;
  const body = await request.json();

  const ingresoMensual = Number(body.ingresoMensual) || 0;
  const metaAhorro = Number(body.metaAhorro) || 0;
  const categoriasGasto = JSON.stringify(body.categoriasGasto || []);
  const categoriasIngreso = JSON.stringify(body.categoriasIngreso || []);
  const notifNotifiedMonth = body.notifNotifiedMonth || null;

  await env.DB.prepare(
    `INSERT INTO perfil (id, ingreso_mensual, meta_ahorro, categorias_gasto, categorias_ingreso, notif_notified_month)
     VALUES (1, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ingreso_mensual = excluded.ingreso_mensual,
       meta_ahorro = excluded.meta_ahorro,
       categorias_gasto = excluded.categorias_gasto,
       categorias_ingreso = excluded.categorias_ingreso,
       notif_notified_month = excluded.notif_notified_month`
  ).bind(ingresoMensual, metaAhorro, categoriasGasto, categoriasIngreso, notifNotifiedMonth).run();

  return Response.json({ ok: true });
}
