# HU — Dashboard de métricas de ventas

**Prioridad:** Media

| Como | Quiero | Para |
| --- | --- | --- |
| Administrador del aplicativo BikeGo | Visualizar un panel con métricas de ventas y productos más vendidos | Tomar decisiones informadas sobre el inventario y las estrategias comerciales |

## INVEST

| I | N | V | E | S | T |
| --- | --- | --- | --- | --- | --- |
| Independiente: consume datos de ventas sin alterar otros módulos. | Negociable: gráficos y rangos de fechas adaptables. | Valioso: aporta inteligencia de negocio. | Estimable: consultas de agregación (SUM, COUNT, GROUP BY). | Pequeña: solo lectura y representación visual. | Testable: se compara con el historial de pedidos. |

## Criterios de aceptación

- **Métricas principales:** ingresos generados, pedidos completados y clientes registrados (además, unidades vendidas).
- **Productos más vendidos:** top 5 por unidades vendidas, con sus ingresos.
- **Filtros por fecha:** Todo, Hoy, Último mes, Último año o un rango personalizado (desde/hasta). Las ventas se agrupan por día (rangos de hasta 62 días) o por mes.
- **Seguridad:** solo el administrador puede consultar `GET /api/dashboard` (401 sin sesión, 403 si es cliente).

### Reglas de cálculo

- Un pedido **completado** es un pedido en estado `pagado`. Pendientes y cancelados no suman.
- Los **ingresos** son la suma del `total` de esos pedidos (incluye el costo de envío).
- La fecha de un pedido es la de su **creación** (`pedido.fecha_creacion`, UTC). Los días del filtro se interpretan en hora de Colombia (UTC-5).
- **Clientes registrados** es el total acumulado: el cliente no guarda fecha de registro, por lo que no depende del filtro.

## Escenarios (Gherkin)

**Característica:** Dashboard y métricas de ventas en el aplicativo web BikeGo.

**Escenario 1: Visualización del panel de control exitosa**
- **Dado que** el administrador ingresa a la sección "Dashboard"
- **Cuando** el sistema carga la vista principal
- **Entonces** muestra las tarjetas con el total de ventas, el recuento de pedidos y los gráficos explicativos.

**Escenario 2: Filtrado de reportes por rango de fechas**
- **Dado que** el administrador se encuentra en el módulo de reportes
- **Cuando** selecciona un rango de fechas específico (ej. "Último mes")
- **Entonces** el sistema recalcula los indicadores y actualiza los gráficos según las transacciones de ese periodo.

**Escenario 3: Filtrar fechas sin información**
- **Dado que** el administrador se encuentra en el módulo de reportes
- **Cuando** selecciona un rango de fechas sin información
- **Entonces** el sistema muestra un mensaje de error ("Datos incompletos").

## Puesta en marcha

Aplicar la migración que agrega la fecha del pedido (rellena los pedidos anteriores a partir de su número de orden):

```bash
npm run db:migrate:local    # o db:migrate:remote en producción
```
