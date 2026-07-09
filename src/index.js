// Worker único: sirve el frontend estático (carpeta public/) y la API bajo /api/*.
// Este es el formato nuevo de Cloudflare (Workers con Static Assets),
// que reemplazó al antiguo modelo de "Pages Functions" (carpeta functions/).

function json(data, init) {
  return Response.json(data, init);
}

function error(message, status) {
  return Response.json({ error: message }, { status: status || 400 });
}

// ---------- PERFIL ----------
async function getPerfil(env) {
  const row = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  if (!row) return json(null);
  return json({
    ingresoMensual: row.ingreso_mensual,
    metaAhorro: row.meta_ahorro,
    categoriasGasto: JSON.parse(row.categorias_gasto),
    categoriasIngreso: JSON.parse(row.categorias_ingreso),
    notifNotifiedMonth: row.notif_notified_month,
    reglaIngresosExtra: row.regla_ingresos_extra || null
  });
}

async function postPerfil(request, env) {
  const body = await request.json();
  const existente = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  const ingresoMensual = Number(body.ingresoMensual) || 0;
  const metaAhorro = Number(body.metaAhorro) || 0;
  const categoriasGasto = JSON.stringify(body.categoriasGasto || []);
  const categoriasIngreso = JSON.stringify(body.categoriasIngreso || []);
  const notifNotifiedMonth = body.notifNotifiedMonth || null;
  const reglaIngresosExtra = body.reglaIngresosExtra !== undefined ? body.reglaIngresosExtra : (existente?.regla_ingresos_extra || null);

  await env.DB.prepare(
    `INSERT INTO perfil (id, ingreso_mensual, meta_ahorro, categorias_gasto, categorias_ingreso, notif_notified_month, regla_ingresos_extra)
     VALUES (1, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ingreso_mensual = excluded.ingreso_mensual,
       meta_ahorro = excluded.meta_ahorro,
       categorias_gasto = excluded.categorias_gasto,
       categorias_ingreso = excluded.categorias_ingreso,
       notif_notified_month = excluded.notif_notified_month,
       regla_ingresos_extra = excluded.regla_ingresos_extra`
  ).bind(ingresoMensual, metaAhorro, categoriasGasto, categoriasIngreso, notifNotifiedMonth, reglaIngresosExtra).run();

  return json({ ok: true });
}

// ---------- MOVIMIENTOS ----------
async function getMovimientos(env) {
  const { results } = await env.DB.prepare("SELECT * FROM movimientos ORDER BY fecha DESC").all();
  return json(results.map((r) => ({
    id: r.id, tipo: r.tipo, monto: r.monto, categoria: r.categoria,
    descripcion: r.descripcion, fecha: r.fecha, extra: !!r.extra
  })));
}

async function postMovimiento(request, env) {
  const body = await request.json();
  if (!body.id || !body.tipo || !body.monto || !body.categoria || !body.fecha) {
    return error("Faltan campos obligatorios");
  }
  await env.DB.prepare(
    `INSERT INTO movimientos (id, tipo, monto, categoria, descripcion, fecha, extra) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(body.id, body.tipo, Number(body.monto), body.categoria, body.descripcion || "", body.fecha, body.extra ? 1 : 0).run();
  return json({ ok: true });
}

async function deleteMovimiento(env, id) {
  await env.DB.prepare("DELETE FROM movimientos WHERE id = ?").bind(id).run();
  return json({ ok: true });
}

// ---------- AHORROS ----------
async function getAhorros(env) {
  const cuentasRes = await env.DB.prepare("SELECT * FROM cuentas_ahorro").all();
  const movsRes = await env.DB.prepare("SELECT * FROM movimientos_ahorro ORDER BY fecha DESC").all();
  return json({
    cuentas: cuentasRes.results.map((c) => ({ id: c.id, nombre: c.nombre, saldo: c.saldo })),
    movimientos: movsRes.results.map((m) => ({
      id: m.id, cuentaId: m.cuenta_id, tipo: m.tipo, monto: m.monto, motivo: m.motivo, fecha: m.fecha
    }))
  });
}

async function postAhorroMovimiento(request, env) {
  const body = await request.json();
  const { id, cuentaId, tipo, monto, motivo, fecha } = body;

  if (!id || !cuentaId || !tipo || !monto || !fecha) return error("Faltan campos obligatorios");
  if (tipo !== "deposito" && tipo !== "retiro") return error("Tipo inválido");

  const cuenta = await env.DB.prepare("SELECT * FROM cuentas_ahorro WHERE id = ?").bind(cuentaId).first();
  if (!cuenta) return error("Cuenta no encontrada", 404);

  const montoNum = Number(monto);
  if (tipo === "retiro" && montoNum > cuenta.saldo) return error("Fondos insuficientes en esa cuenta");

  const nuevoSaldo = tipo === "deposito" ? cuenta.saldo + montoNum : cuenta.saldo - montoNum;

  await env.DB.batch([
    env.DB.prepare("UPDATE cuentas_ahorro SET saldo = ? WHERE id = ?").bind(nuevoSaldo, cuentaId),
    env.DB.prepare(
      "INSERT INTO movimientos_ahorro (id, cuenta_id, tipo, monto, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, cuentaId, tipo, montoNum, motivo || "", fecha)
  ]);

  return json({
    cuenta: { id: cuenta.id, nombre: cuenta.nombre, saldo: nuevoSaldo },
    movimiento: { id, cuentaId, tipo, monto: montoNum, motivo: motivo || "", fecha }
  });
}

// ---------- PRESTAMOS ----------
async function getPrestamos(env) {
  const { results } = await env.DB.prepare("SELECT * FROM prestamos ORDER BY fecha DESC").all();
  return json(results.map((p) => ({
    id: p.id, persona: p.persona, monto: p.monto, fecha: p.fecha, nota: p.nota,
    estado: p.estado, montoDevuelto: p.monto_devuelto
  })));
}

async function postPrestamo(request, env) {
  const body = await request.json();
  if (!body.id || !body.persona || !body.monto || !body.fecha) return error("Faltan campos obligatorios");
  await env.DB.prepare(
    `INSERT INTO prestamos (id, persona, monto, fecha, nota, estado, monto_devuelto) VALUES (?, ?, ?, ?, ?, 'pendiente', 0)`
  ).bind(body.id, body.persona, Number(body.monto), body.fecha, body.nota || "").run();
  return json({ ok: true });
}

async function patchPrestamo(request, env, id) {
  const body = await request.json();
  const prestamo = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(id).first();
  if (!prestamo) return error("Préstamo no encontrado", 404);

  if (body.accion === "devuelto") {
    await env.DB.prepare("UPDATE prestamos SET estado = 'devuelto', monto_devuelto = monto WHERE id = ?").bind(id).run();
  } else if (body.accion === "abono") {
    const abono = Number(body.monto);
    const restante = prestamo.monto - prestamo.monto_devuelto;
    if (!abono || abono <= 0 || abono > restante) return error("Monto de abono inválido");
    const nuevoMontoDevuelto = prestamo.monto_devuelto + abono;
    const nuevoEstado = nuevoMontoDevuelto >= prestamo.monto ? "devuelto" : "parcial";
    await env.DB.prepare("UPDATE prestamos SET estado = ?, monto_devuelto = ? WHERE id = ?")
      .bind(nuevoEstado, nuevoMontoDevuelto, id).run();
  } else {
    return error("Acción inválida");
  }

  const actualizado = await env.DB.prepare("SELECT * FROM prestamos WHERE id = ?").bind(id).first();
  return json({
    id: actualizado.id, persona: actualizado.persona, monto: actualizado.monto, fecha: actualizado.fecha,
    nota: actualizado.nota, estado: actualizado.estado, montoDevuelto: actualizado.monto_devuelto
  });
}

// ---------- LIMITES POR CATEGORÍA ----------
// Algunos límites agrupan varias categorías de movimiento reales (según tus cartolas).
// Si un límite no está aquí, se asume que agrupa solo su propia categoría.
const GRUPOS_LIMITE = {
  "Servicios personales": ["Comunicación", "Apps y suscripciones"],
  "Resto": ["Compras varias", "Transferencias", "Efectivo", "Comisiones e intereses"]
};

async function getLimites(env) {
  const { results: limites } = await env.DB.prepare("SELECT * FROM limites").all();
  const perfil = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  if (!perfil) return json([]);

  const ingresoMensual = perfil.ingreso_mensual;
  const mesKey = new Date().toISOString().slice(0, 7);
  const out = [];

  for (const lim of limites) {
    const monto = Math.round(ingresoMensual * (lim.porcentaje / 100));
    let gastado = 0;

    if (lim.categoria === "Ahorro") {
      const { results } = await env.DB.prepare(
        "SELECT tipo, monto FROM movimientos_ahorro WHERE substr(fecha,1,7) = ?"
      ).bind(mesKey).all();
      gastado = results.reduce((a, r) => a + (r.tipo === "deposito" ? r.monto : -r.monto), 0);
    } else {
      const cats = GRUPOS_LIMITE[lim.categoria] || [lim.categoria];
      const placeholders = cats.map(() => "?").join(",");
      const row = await env.DB.prepare(
        `SELECT COALESCE(SUM(monto),0) as total FROM movimientos WHERE tipo='gasto' AND extra=0 AND substr(fecha,1,7)=? AND categoria IN (${placeholders})`
      ).bind(mesKey, ...cats).first();
      gastado = row?.total || 0;
    }

    const pct = monto > 0 ? Math.round((gastado / monto) * 100) : 0;
    const cumplido = lim.tipo === "minimo" ? gastado >= monto : gastado <= monto;
    out.push({ categoria: lim.categoria, tipo: lim.tipo, porcentaje: lim.porcentaje, monto, gastado, pct, cumplido, regla: lim.regla });
  }

  return json(out);
}

// ---------- IMPORTACIÓN MASIVA ----------
function slug(s) {
  return s.toString().toLowerCase().trim()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

async function postImportar(request, env) {
  const body = await request.json();
  const config = body.config || {};
  const limites = body.limites || [];
  const movimientos = body.movimientos || [];
  const movimientosAhorro = body.movimientosAhorro || [];

  // 1) Perfil: ingreso, meta, regla de ingresos extra, y categorías nuevas detectadas
  const perfilActual = await env.DB.prepare("SELECT * FROM perfil WHERE id = 1").first();
  let categoriasGasto = perfilActual ? JSON.parse(perfilActual.categorias_gasto) : ["Comida","Transporte","Vivienda","Salud","Ocio","Servicios","Otros"];
  let categoriasIngreso = perfilActual ? JSON.parse(perfilActual.categorias_ingreso) : ["Sueldo","Freelance","Venta","Otro"];

  const catsGastoNuevas = [...new Set(movimientos.filter(m => m.tipo === "gasto" && !categoriasGasto.includes(m.categoria)).map(m => m.categoria))];
  const catsIngresoNuevas = [...new Set(movimientos.filter(m => m.tipo === "ingreso" && !categoriasIngreso.includes(m.categoria)).map(m => m.categoria))];
  categoriasGasto = [...categoriasGasto, ...catsGastoNuevas];
  categoriasIngreso = [...categoriasIngreso, ...catsIngresoNuevas];

  const ingresoMensual = config.ingresoMensualRecurrente ?? (perfilActual?.ingreso_mensual || 0);
  const metaAhorro = config.metaAhorroTotal ?? (perfilActual?.meta_ahorro || 0);
  const reglaIngresosExtra = config.reglaIngresosExtra ?? (perfilActual?.regla_ingresos_extra || null);

  await env.DB.prepare(
    `INSERT INTO perfil (id, ingreso_mensual, meta_ahorro, categorias_gasto, categorias_ingreso, notif_notified_month, regla_ingresos_extra)
     VALUES (1, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       ingreso_mensual = excluded.ingreso_mensual,
       meta_ahorro = excluded.meta_ahorro,
       categorias_gasto = excluded.categorias_gasto,
       categorias_ingreso = excluded.categorias_ingreso,
       regla_ingresos_extra = excluded.regla_ingresos_extra`
  ).bind(ingresoMensual, metaAhorro, JSON.stringify(categoriasGasto), JSON.stringify(categoriasIngreso), perfilActual?.notif_notified_month || null, reglaIngresosExtra).run();

  // 2) Límites por categoría
  for (const lim of limites) {
    await env.DB.prepare(
      `INSERT INTO limites (categoria, tipo, porcentaje, regla) VALUES (?, ?, ?, ?)
       ON CONFLICT(categoria) DO UPDATE SET tipo=excluded.tipo, porcentaje=excluded.porcentaje, regla=excluded.regla`
    ).bind(lim.categoria, lim.tipo, lim.porcentaje, lim.regla || null).run();
  }

  // 3) Cuentas de ahorro: reutilizar por nombre o crear las que falten
  const { results: cuentasExistentes } = await env.DB.prepare("SELECT * FROM cuentas_ahorro").all();
  const cuentaMap = {};
  cuentasExistentes.forEach((c) => { cuentaMap[c.nombre.trim().toLowerCase()] = c.id; });
  const nombresAhorro = [...new Set(movimientosAhorro.map((m) => m.cuenta))];
  const cuentasNuevas = [];
  for (const nombre of nombresAhorro) {
    const key = nombre.trim().toLowerCase();
    if (!cuentaMap[key]) {
      const id = slug(nombre);
      cuentaMap[key] = id;
      cuentasNuevas.push({ id, nombre });
    }
  }
  for (const c of cuentasNuevas) {
    await env.DB.prepare("INSERT OR IGNORE INTO cuentas_ahorro (id, nombre, saldo) VALUES (?, ?, 0)").bind(c.id, c.nombre).run();
  }

  // 4) Movimientos (ingreso/gasto) — se ignoran duplicados exactos (fecha+monto+descripción)
  let movInsertados = 0;
  for (let i = 0; i < movimientos.length; i += 50) {
    const chunk = movimientos.slice(i, i + 50);
    const statements = chunk.map((m) => {
      const extraInfo = [m.banco, m.cuenta].filter(Boolean).join(" - ");
      const desc = extraInfo ? `${m.descripcion || ""} (${extraInfo})`.trim() : (m.descripcion || "");
      return env.DB.prepare(
        "INSERT OR IGNORE INTO movimientos (id, tipo, monto, categoria, descripcion, fecha, extra) VALUES (?, ?, ?, ?, ?, ?, 0)"
      ).bind(crypto.randomUUID(), m.tipo, Number(m.monto), m.categoria, desc, m.fecha);
    });
    const res = await env.DB.batch(statements);
    movInsertados += res.filter((r) => r.meta.changes > 0).length;
  }

  // 5) Movimientos de ahorro — ídem, y se actualiza el saldo solo por lo realmente insertado
  let ahorroInsertados = 0;
  const saldoDeltas = {};
  for (let i = 0; i < movimientosAhorro.length; i += 50) {
    const chunk = movimientosAhorro.slice(i, i + 50);
    const statements = chunk.map((m) => {
      const cuentaId = cuentaMap[m.cuenta.trim().toLowerCase()];
      return env.DB.prepare(
        "INSERT OR IGNORE INTO movimientos_ahorro (id, cuenta_id, tipo, monto, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?)"
      ).bind(crypto.randomUUID(), cuentaId, m.tipo, Number(m.monto), m.descripcion || "", m.fecha);
    });
    const res = await env.DB.batch(statements);
    res.forEach((r, idx) => {
      if (r.meta.changes > 0) {
        const item = chunk[idx];
        const cuentaId = cuentaMap[item.cuenta.trim().toLowerCase()];
        const delta = item.tipo === "deposito" ? Number(item.monto) : -Number(item.monto);
        saldoDeltas[cuentaId] = (saldoDeltas[cuentaId] || 0) + delta;
        ahorroInsertados++;
      }
    });
  }
  for (const [cuentaId, delta] of Object.entries(saldoDeltas)) {
    await env.DB.prepare("UPDATE cuentas_ahorro SET saldo = saldo + ? WHERE id = ?").bind(delta, cuentaId).run();
  }

  return json({
    ok: true,
    categoriasCreadas: [...catsGastoNuevas, ...catsIngresoNuevas],
    cuentasCreadas: cuentasNuevas.map((c) => c.nombre),
    limitesGuardados: limites.length,
    movimientosInsertados: movInsertados,
    movimientosOmitidos: movimientos.length - movInsertados,
    ahorroInsertados,
    ahorroOmitidos: movimientosAhorro.length - ahorroInsertados
  });
}


export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method;

    try {
      if (pathname === "/api/perfil") {
        if (method === "GET") return await getPerfil(env);
        if (method === "POST") return await postPerfil(request, env);
      }

      if (pathname === "/api/movimientos") {
        if (method === "GET") return await getMovimientos(env);
        if (method === "POST") return await postMovimiento(request, env);
      }
      let m = pathname.match(/^\/api\/movimientos\/([^/]+)$/);
      if (m && method === "DELETE") return await deleteMovimiento(env, m[1]);

      if (pathname === "/api/ahorros" && method === "GET") return await getAhorros(env);
      if (pathname === "/api/ahorros/movimiento" && method === "POST") return await postAhorroMovimiento(request, env);

      if (pathname === "/api/prestamos") {
        if (method === "GET") return await getPrestamos(env);
        if (method === "POST") return await postPrestamo(request, env);
      }
      m = pathname.match(/^\/api\/prestamos\/([^/]+)$/);
      if (m && method === "PATCH") return await patchPrestamo(request, env, m[1]);

      if (pathname === "/api/limites" && method === "GET") return await getLimites(env);
      if (pathname === "/api/importar" && method === "POST") return await postImportar(request, env);

      if (pathname.startsWith("/api/")) return error("Ruta no encontrada", 404);

      // Cualquier otra ruta: que la sirvan los archivos estáticos (público)
      return env.ASSETS.fetch(request);
    } catch (err) {
      return error(err.message || "Error interno", 500);
    }
  }
};
