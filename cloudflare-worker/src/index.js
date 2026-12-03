import bcrypt from "bcryptjs";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };
const METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function response(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...headers } });
}
function fail(message, status = 400) { return response({ ok: false, message }, status); }
function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.FRONTEND_ORIGIN || "*";
  return {
    "access-control-allow-origin": allowed === "*" ? "*" : (origin === allowed ? allowed : allowed),
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type,Authorization",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value) {
  const base = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base + "=".repeat((4 - base.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function signToken(payload, secret) {
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(header + "." + body));
  return header + "." + body + "." + b64url(new Uint8Array(sig));
}
async function verifyToken(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Token inválido");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("HMAC", key, fromB64url(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!valid) throw new Error("Token inválido");
  const payload = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
  if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) throw new Error("Token expirado");
  return payload;
}
function emailValue(value) {
  const email = String(value || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("El correo no tiene un formato válido");
  return email;
}
function required(value, name, max = 255) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error(name + " es obligatorio o supera el límite permitido");
  return value.trim();
}
function idValue(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Identificador inválido");
  return id;
}
function moneyCents(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new Error("Importe monetario inválido");
  const [whole, fraction = ""] = text.split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents < 0) throw new Error("Importe fuera de rango");
  return cents;
}
function sqlMoney(cents) { return (Math.floor(cents / 100) + "." + String(cents % 100).padStart(2, "0")); }
function options(value) {
  return [...new Set(String(value || "").split(/[,;\n]/).map(x => x.trim()).filter(Boolean))];
}
function validateVariant(item, article) {
  const colors = options(article.colores_disponibles);
  const sizes = options(article.tallas_disponibles);
  if (colors.length && !colors.some(x => x.toLocaleLowerCase("es") === String(item.color_seleccionado || "").toLocaleLowerCase("es"))) throw new Error("Selecciona un color válido para " + article.nombre);
  if (!colors.length && item.color_seleccionado) throw new Error("Este artículo no tiene colores configurados");
  const allowedSizes = sizes.length ? sizes : (article.talla ? [String(article.talla)] : []);
  if (allowedSizes.length && !allowedSizes.some(x => x.toLocaleLowerCase("es") === String(item.talla_seleccionada || "").toLocaleLowerCase("es"))) throw new Error("Selecciona una talla válida para " + article.nombre);
  if (!allowedSizes.length && item.talla_seleccionada) throw new Error("Este artículo no tiene tallas configuradas");
}
async function currentUser(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) throw Object.assign(new Error("Se requiere un token Bearer"), { status: 401 });
  try {
    const p = await verifyToken(header.slice(7), env.JWT_SECRET);
    if (!["cliente", "administrador"].includes(p.tipo_usuario)) throw new Error();
    return { id: Number(p.sub), tipo_usuario: p.tipo_usuario };
  } catch {
    throw Object.assign(new Error("Token inválido o expirado"), { status: 401 });
  }
}
async function userFromDb(env, user) {
  if (user.tipo_usuario === "administrador") {
    return await env.DB.prepare("SELECT id_admin, nombre, email FROM administrador WHERE id_admin = ?").bind(user.id).first();
  }
  return await env.DB.prepare("SELECT c.id_cliente, c.nombre_completo, c.correo, c.direccion, t.telefono FROM cliente c LEFT JOIN telefono t ON t.id_cliente = c.id_cliente WHERE c.id_cliente = ?").bind(user.id).first();
}
function publicUser(row, type) {
  if (type === "administrador") return { id_admin: row.id_admin, nombre: row.nombre, nombre_completo: row.nombre, email: row.email, tipo_usuario: type, rol: "admin" };
  return { id_cliente: row.id_cliente, nombre: row.nombre_completo, nombre_completo: row.nombre_completo, correo: row.correo, email: row.correo, direccion: row.direccion, telefono: row.telefono || null, tipo_usuario: "cliente", rol: "cliente" };
}
async function issueToken(user, type, secret) {
  const id = type === "administrador" ? user.id_admin : user.id_cliente;
  const now = Math.floor(Date.now() / 1000);
  return signToken({ sub: id, tipo_usuario: type, iat: now, exp: now + 7200 }, secret);
}
async function handle(request, env) {
  if (!env.DB) return fail("Falta configurar el binding D1 llamado DB", 500);
  if (!env.JWT_SECRET) return fail("Falta configurar el secreto JWT_SECRET", 500);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  if (!METHODS.has(method)) return fail("Método no permitido", 405);

  if (method === "GET" && path === "/api/health") {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return response({ ok: true, database: "connected", service: "bike_store_api" });
  }

  if (method === "POST" && path === "/api/auth/register") {
    const body = await request.json();
    const nombre = required(body.nombre_completo || body.nombre, "nombre_completo", 150);
    const correo = emailValue(body.correo || body.email);
    const password = required(body.contrasena || body.password, "contrasena", 72);
    if (password.length < 8) return fail("La contraseña debe tener al menos 8 caracteres");
    const direccion = String(body.direccion || "").trim().slice(0, 255);
    const telefono = String(body.telefono || "").trim().slice(0, 30);
    const exists = await env.DB.prepare("SELECT 1 AS found FROM cliente WHERE correo = ? UNION ALL SELECT 1 AS found FROM administrador WHERE email = ? LIMIT 1").bind(correo, correo).first();
    if (exists) return fail("Ya existe una cuenta con ese correo", 409);
    const hash = await bcrypt.hash(password, 12);
    const result = await env.DB.prepare("INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion) VALUES (?, ?, ?, ?)").bind(nombre, correo, hash, direccion).run();
    const id = Number(result.meta.last_row_id);
    if (telefono) await env.DB.prepare("INSERT INTO telefono (id_cliente, telefono) VALUES (?, ?)").bind(id, telefono).run();
    return response({ ok: true, message: "Cuenta de cliente creada", user: { id_cliente: id, nombre_completo: nombre, correo, tipo_usuario: "cliente", rol: "cliente" } }, 201);
  }

  if (method === "POST" && path === "/api/auth/login") {
    const body = await request.json();
    const correo = emailValue(body.correo || body.email);
    const password = required(body.contrasena || body.password, "contrasena", 72);
    const type = body.tipo_usuario;
    if (type && !["cliente", "administrador", "admin"].includes(type)) return fail("tipo_usuario debe ser cliente o administrador");
    const client = (!type || type === "cliente") ? await env.DB.prepare("SELECT id_cliente, nombre_completo, correo, hash_contrasena FROM cliente WHERE correo = ?").bind(correo).first() : null;
    const admin = (!type || type === "administrador" || type === "admin") ? await env.DB.prepare("SELECT id_admin, nombre, email, hash_contrasena FROM administrador WHERE email = ?").bind(correo).first() : null;
    if (client && admin && !type) return fail("El correo identifica más de una cuenta; indica tipo_usuario", 409);
    const row = admin || client;
    const role = admin ? "administrador" : "cliente";
    if (!row || !(await bcrypt.compare(password, row.hash_contrasena))) return fail("Correo o contraseña incorrectos", 401);
    const user = publicUser(row, role);
    const token = await issueToken(row, role, env.JWT_SECRET);
    return response({ ok: true, user, token });
  }

  if (path === "/api/auth/me" && method === "GET") {
    const auth = await currentUser(request, env);
    const row = await userFromDb(env, auth);
    if (!row) return fail("La cuenta ya no existe", 401);
    return response({ ok: true, user: publicUser(row, auth.tipo_usuario) });
  }

  if (path === "/api/articulos" && method === "GET") {
    const { results } = await env.DB.prepare("SELECT id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, unidades_disponibles, fecha_actualizacion FROM articulo WHERE activo = 1 ORDER BY id_articulo DESC").all();
    return response({ ok: true, data: results });
  }

  const articleMatch = path.match(/^\/api\/articulos\/(\d+)$/);
  if (articleMatch && method === "GET") {
    const id = idValue(articleMatch[1]);
    const row = await env.DB.prepare("SELECT id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, unidades_disponibles, fecha_actualizacion FROM articulo WHERE id_articulo = ? AND activo = 1").bind(id).first();
    if (!row) return fail("Artículo no encontrado", 404);
    return response({ ok: true, data: row });
  }

  if (path === "/api/articulos" && ["POST"].includes(method)) {
    const auth = await currentUser(request, env);
    if (auth.tipo_usuario !== "administrador") return fail("Esta operación requiere una cuenta de administrador", 403);
    const b = await request.json();
    const name = required(b.nombre, "nombre", 150);
    const category = String(b.categoria || "urbana");
    const validCategories = ["carretera","urbana","eléctrica","montaña","cascos","guantes","luces","candados","herramientas","bolsos-y-alforjas","portabotellas-y-botellas","ropa-ciclista"];
    if (!validCategories.includes(category)) return fail("Categoría no válida");
    const price = moneyCents(b.precio);
    if (price <= 0) return fail("El precio debe ser mayor que cero");
    const stock = Number(b.unidades_disponibles ?? 0);
    if (!Number.isSafeInteger(stock) || stock < 0) return fail("Existencias inválidas");
    const r = await env.DB.prepare("INSERT INTO articulo (id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, unidades_disponibles) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(auth.id, name, b.descripcion || null, category, b.marca || null, b.talla || null, b.colores_disponibles || null, b.tallas_disponibles || null, sqlMoney(price), stock).run();
    const data = await env.DB.prepare("SELECT * FROM articulo WHERE id_articulo = ?").bind(r.meta.last_row_id).first();
    return response({ ok: true, data }, 201);
  }

  if (articleMatch && method === "PUT") {
    const auth = await currentUser(request, env);
    if (auth.tipo_usuario !== "administrador") return fail("Esta operación requiere una cuenta de administrador", 403);
    const id = idValue(articleMatch[1]);
    const b = await request.json();
    const name = required(b.nombre, "nombre", 150);
    const price = moneyCents(b.precio);
    const stock = Number(b.unidades_disponibles);
    if (price <= 0 || !Number.isSafeInteger(stock) || stock < 0) return fail("Precio o existencias inválidas");
    const r = await env.DB.prepare("UPDATE articulo SET nombre=?, descripcion=?, categoria=?, marca=?, talla=?, colores_disponibles=?, tallas_disponibles=?, precio=?, unidades_disponibles=?, fecha_actualizacion=CURRENT_TIMESTAMP WHERE id_articulo=? AND activo=1").bind(name,b.descripcion||null,b.categoria||"urbana",b.marca||null,b.talla||null,b.colores_disponibles||null,b.tallas_disponibles||null,sqlMoney(price),stock,id).run();
    if (!r.meta.changes) return fail("Artículo no encontrado", 404);
    return response({ ok: true, data: await env.DB.prepare("SELECT * FROM articulo WHERE id_articulo=?").bind(id).first() });
  }

  if (articleMatch && method === "DELETE") {
    const auth = await currentUser(request, env);
    if (auth.tipo_usuario !== "administrador") return fail("Esta operación requiere una cuenta de administrador", 403);
    const id = idValue(articleMatch[1]);
    try {
      const r = await env.DB.prepare("DELETE FROM articulo WHERE id_articulo=? AND activo=1").bind(id).run();
      if (!r.meta.changes) return fail("Artículo no encontrado", 404);
      return response({ ok: true, data: { id_articulo: id, archivado: false } });
    } catch (e) {
      const r = await env.DB.prepare("UPDATE articulo SET activo=0, fecha_actualizacion=CURRENT_TIMESTAMP WHERE id_articulo=? AND activo=1").bind(id).run();
      if (!r.meta.changes) return fail("Artículo no encontrado", 404);
      return response({ ok: true, data: { id_articulo: id, archivado: true } });
    }
  }

  if (path === "/api/pedidos" && method === "GET") {
    const auth = await currentUser(request, env);
    const query = auth.tipo_usuario === "administrador"
      ? env.DB.prepare("SELECT * FROM pedido ORDER BY id_pedido DESC")
      : env.DB.prepare("SELECT * FROM pedido WHERE id_cliente=? ORDER BY id_pedido DESC").bind(auth.id);
    const { results } = await query.all();
    return response({ ok: true, data: results });
  }

  const orderMatch = path.match(/^\/api\/pedidos\/(\d+)(?:\/(cancelar|pagos))?$/);
  if (orderMatch && method === "GET" && !orderMatch[2]) {
    const auth = await currentUser(request, env);
    const id = idValue(orderMatch[1]);
    const order = auth.tipo_usuario === "administrador"
      ? await env.DB.prepare("SELECT * FROM pedido WHERE id_pedido=?").bind(id).first()
      : await env.DB.prepare("SELECT * FROM pedido WHERE id_pedido=? AND id_cliente=?").bind(id, auth.id).first();
    if (!order) return fail("Pedido no encontrado", 404);
    const { results: items } = await env.DB.prepare("SELECT * FROM detalle_pedido WHERE id_pedido=? ORDER BY id_detalle_pedido").bind(id).all();
    const payment = await env.DB.prepare("SELECT metodo_pago, referencia_transaccion FROM pago WHERE id_pedido=? LIMIT 1").bind(id).first();
    return response({ ok: true, data: { ...order, articulos: items, pago: payment || null, pago_simulado: Boolean(payment?.referencia_transaccion?.startsWith("SIMULADO-")) } });
  }

  if (path === "/api/pedidos" && method === "POST") {
    const auth = await currentUser(request, env);
    if (auth.tipo_usuario !== "cliente") return fail("Solo una cuenta de cliente puede crear pedidos", 403);
    const b = await request.json();
    const department = required(b.departamento_envio, "departamento_envio", 100);
    const city = required(b.ciudad_envio, "ciudad_envio", 100);
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 50) return fail("items debe contener entre 1 y 50 artículos");
    const grouped = new Map();
    for (const item of b.items) {
      const id = idValue(item.id_articulo);
      const qty = Number(item.cantidad);
      if (!Number.isSafeInteger(qty) || qty < 1 || qty > 10000) return fail("Cantidad inválida");
      const key = [id,item.color_seleccionado||"",item.talla_seleccionada||""].join("|");
      const old = grouped.get(key);
      if (old) old.cantidad += qty;
      else grouped.set(key,{id_articulo:id,cantidad:qty,color_seleccionado:item.color_seleccionado||null,talla_seleccionada:item.talla_seleccionada||null});
    }
    const lines = [...grouped.values()];
    const totals = new Map();
    for (const line of lines) totals.set(line.id_articulo,(totals.get(line.id_articulo)||0)+line.cantidad);
    const ids = [...totals.keys()];
    const placeholders = ids.map(()=>"?").join(",");
    const { results: articles } = await env.DB.prepare("SELECT id_articulo,nombre,precio,unidades_disponibles,talla,colores_disponibles,tallas_disponibles FROM articulo WHERE activo=1 AND id_articulo IN ("+placeholders+")").bind(...ids).all();
    if (articles.length !== ids.length) return fail("Uno o más artículos no existen",404);
    const byId = new Map(articles.map(a=>[a.id_articulo,a]));
    let cents = 0;
    const orderLines = [];
    for (const line of lines) {
      const a = byId.get(line.id_articulo);
      if (Number(a.unidades_disponibles) < totals.get(line.id_articulo)) return fail("Existencias insuficientes para: "+a.nombre,409);
      validateVariant(line,a);
      const unit = moneyCents(a.precio);
      const subtotal = unit*line.cantidad;
      cents += subtotal;
      if (!Number.isSafeInteger(cents)) return fail("Total fuera de rango");
      orderLines.push({ ...line, nombre_producto:a.nombre, precio_unitario:sqlMoney(unit), subtotal:sqlMoney(subtotal) });
    }
    const total = sqlMoney(cents);
    const orderNumber = "ORD-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+crypto.randomUUID().slice(0,8).toUpperCase();
    const methodKey = String(b.metodo_pago_simulado || "").toLowerCase();
    const methods = { nequi:"Nequi (simulado)",pse:"PSE (simulado)",bancolombia:"Bancolombia (simulado)",visa:"Visa (simulado)",mastercard:"Mastercard (simulado)",paypal:"PayPal (simulado)",paypak:"PayPak (simulado)",otro:"Otro método (simulado)" };
    if (methodKey && !methods[methodKey]) return fail("Método de pago simulado no permitido");
    const statements = [
      env.DB.prepare("INSERT INTO pedido (id_cliente,numero_orden,subtotal,total,departamento_envio,ciudad_envio,telefono_envio,estado) VALUES (?,?,?,?,?,?,?,'pendiente')").bind(auth.id,orderNumber,total,total,department,city,b.telefono_envio||null)
    ];
    // D1 batch is atomic. A DB trigger rejects negative stock and rolls back the complete batch.
    for (const line of orderLines) {
      statements.push(env.DB.prepare("INSERT INTO detalle_pedido (id_pedido,id_articulo,nombre_producto,cantidad,precio_unitario,subtotal,color_seleccionado,talla_seleccionada) VALUES ((SELECT id_pedido FROM pedido WHERE numero_orden=?),?,?,?,?,?,?,?)").bind(orderNumber,line.id_articulo,line.nombre_producto,line.cantidad,line.precio_unitario,line.subtotal,line.color_seleccionado,line.talla_seleccionada));
      statements.push(env.DB.prepare("UPDATE articulo SET unidades_disponibles=unidades_disponibles-?,fecha_actualizacion=CURRENT_TIMESTAMP WHERE id_articulo=? AND unidades_disponibles>=?").bind(line.cantidad,line.id_articulo,line.cantidad));
    }
    if (methodKey) {
      statements.push(env.DB.prepare("INSERT INTO pago (id_pedido,importe,metodo_pago,referencia_transaccion) SELECT id_pedido,?,?,? FROM pedido WHERE numero_orden=?").bind(total,methods[methodKey],"SIMULADO-"+orderNumber,orderNumber));
      statements.push(env.DB.prepare("UPDATE pedido SET estado='pagado' WHERE numero_orden=?").bind(orderNumber));
    }
    await env.DB.batch(statements);
    const created = await env.DB.prepare("SELECT id_pedido FROM pedido WHERE numero_orden=?").bind(orderNumber).first();
    return response({ ok:true, data:{ id_pedido:created.id_pedido,numero_orden:orderNumber,subtotal:total,total,departamento_envio:department,ciudad_envio:city,telefono_envio:b.telefono_envio||null,estado:methodKey?"pagado":"pendiente",pago:methodKey?{metodo_pago:methods[methodKey],referencia_transaccion:"SIMULADO-"+orderNumber}:null,pago_simulado:Boolean(methodKey),articulos:orderLines } },201);
  }

  if (orderMatch && orderMatch[2] === "cancelar" && method === "PATCH") {
    const auth = await currentUser(request, env);
    const id = idValue(orderMatch[1]);
    const order = auth.tipo_usuario === "administrador"
      ? await env.DB.prepare("SELECT * FROM pedido WHERE id_pedido=?").bind(id).first()
      : await env.DB.prepare("SELECT * FROM pedido WHERE id_pedido=? AND id_cliente=?").bind(id,auth.id).first();
    if (!order) return fail("Pedido no encontrado",404);
    if (order.estado !== "pendiente") return fail("Solo se pueden cancelar pedidos pendientes",409);
    const { results: lines } = await env.DB.prepare("SELECT id_articulo,cantidad FROM detalle_pedido WHERE id_pedido=?").bind(id).all();
    const stmts = lines.map(line=>env.DB.prepare("UPDATE articulo SET unidades_disponibles=unidades_disponibles+?,fecha_actualizacion=CURRENT_TIMESTAMP WHERE id_articulo=?").bind(line.cantidad,line.id_articulo));
    stmts.push(env.DB.prepare("UPDATE pedido SET estado='cancelado' WHERE id_pedido=? AND estado='pendiente'").bind(id));
    await env.DB.batch(stmts);
    return response({ ok:true,data:{id_pedido:id,estado:"cancelado",stock_restaurado:true} });
  }

  if (orderMatch && orderMatch[2] === "pagos" && method === "POST") {
    const auth = await currentUser(request, env);
    if (auth.tipo_usuario !== "administrador") return fail("Esta operación requiere una cuenta de administrador",403);
    const id = idValue(orderMatch[1]);
    const b = await request.json();
    const amount = moneyCents(b.importe);
    const order = await env.DB.prepare("SELECT * FROM pedido WHERE id_pedido=?").bind(id).first();
    if (!order) return fail("Pedido no encontrado",404);
    if (order.estado !== "pendiente") return fail("Solo se puede registrar el pago de un pedido pendiente",409);
    if (amount !== moneyCents(order.total)) return fail("El importe debe coincidir con el total del pedido");
    const method = required(b.metodo_pago,"metodo_pago",80);
    const reference = b.referencia_transaccion ? String(b.referencia_transaccion).slice(0,150) : null;
    const stmts = [
      env.DB.prepare("INSERT INTO pago (id_pedido,importe,metodo_pago,referencia_transaccion) VALUES (?,?,?,?)").bind(id,sqlMoney(amount),method,reference),
      env.DB.prepare("UPDATE pedido SET estado='pagado' WHERE id_pedido=? AND estado='pendiente'").bind(id)
    ];
    await env.DB.batch(stmts);
    return response({ok:true,data:{id_pedido:id,importe:sqlMoney(amount),metodo_pago:method,referencia_transaccion:reference,estado_pedido:"pagado"}},201);
  }

  return fail("Ruta no encontrada",404);
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    try {
      const result = await handle(request, env);
      const merged = new Headers(result.headers);
      for (const [k,v] of Object.entries(headers)) merged.set(k,v);
      return new Response(result.body, { status: result.status, headers: merged });
    } catch (error) {
      const status = error.status || 400;
      return response({ ok:false, message: error.message || "Error interno del servidor" }, status, headers);
    }
  }
};
