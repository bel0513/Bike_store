# Pruebas de bike_store con Thunder Client

Base local: `http://localhost:3000/api`. Ejecuta el backend con `npm run dev` y verifica primero `GET /health` (debe indicar que MySQL está conectado). Para las rutas protegidas, agrega `Authorization: Bearer <token>`.

## 1. Registrar un cliente

`POST /auth/register` — Body JSON:

```json
{
  "nombre_completo": "Cliente de prueba",
  "correo": "cliente.prueba@example.com",
  "contrasena": "ClaveSegura123",
  "direccion": "Calle 10 # 20-30",
  "telefono": "+573001234567"
}
```

## 2. Iniciar sesión

`POST /auth/login` — Body JSON para cliente:

```json
{
  "correo": "cliente.prueba@example.com",
  "contrasena": "ClaveSegura123",
  "tipo_usuario": "cliente"
}
```

Copia el valor `token` de la respuesta. Para el administrador, usa el `ADMIN_EMAIL` y `ADMIN_PASSWORD` configurados en `backend/.env` y `tipo_usuario: "administrador"`.

## 3. Crear artículo como administrador

`POST /articulos` — Bearer token de administrador:

```json
{
  "nombre": "Bicicleta de prueba",
  "descripcion": "Bicicleta urbana de 7 velocidades",
  "colores_disponibles": "Negro mate, Azul",
  "tallas_disponibles": "S, M, L",
  "precio": "250000.00",
  "unidades_disponibles": 4
}
```

Las opciones de color y talla son editables; las unidades disponibles son el stock total compartido. Guarda el `id_articulo` de la respuesta. `GET /articulos` es público.

## 4. Crear pedido como cliente

`POST /pedidos` — Bearer token de cliente:

```json
{
  "departamento_envio": "Cundinamarca",
  "ciudad_envio": "Bogotá",
  "telefono_envio": "+573001234567",
  "metodo_pago_simulado": "nequi",
  "items": [{ "id_articulo": 1, "cantidad": 2, "color_seleccionado": "Negro mate", "talla_seleccionada": "M" }]
}
```

`metodo_pago_simulado` es opcional y acepta `nequi`, `pse`, `bancolombia`, `visa`, `mastercard`, `paypal`, `paypak` u `otro`. Si se envía uno, el servidor crea el pedido, registra la referencia `SIMULADO-*` y lo marca pagado solo en modo demo, dentro de la misma transacción. Si se omite, queda pendiente. No se reciben ni guardan datos reales de tarjeta/cuenta; no ocurre ningún cobro. La respuesta incluye el total calculado desde MySQL, las variantes guardadas y el stock ya descontado.

## 5. Cancelar y comprobar stock

`PATCH /pedidos/:id_pedido/cancelar` — token del propietario. Revisa `GET /articulos/:id_articulo`: las existencias deben volver al valor inicial. Repite la cancelación: debe responder `409` y no aumentar el stock otra vez.

## 6. Confirmar pago

La tienda tiene un flujo de pago de demostración por `POST /pedidos` usando `metodo_pago_simulado`; sirve para probar pantallas y estados, no acredita una transacción real. No ingreses datos de tarjeta ni credenciales.

La ruta administrativa `POST /pedidos/:id_pedido/pagos` que se conserva es únicamente para registrar un pago verificado por fuera de la API:

```json
{
  "importe": "500000.00",
  "metodo_pago": "transferencia",
  "referencia_transaccion": "REF-TEST-001"
}
```

El importe debe coincidir con el total y el estado pasa a `pagado`; esta API no procesa tarjetas ni transfiere dinero.
