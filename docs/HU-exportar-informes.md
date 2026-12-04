# HU — Exportar informes de ventas (PDF / Excel)

**Prioridad:** Baja

| Como | Quiero | Para |
| --- | --- | --- |
| Administrador del aplicativo BikeGo | Exportar los reportes de ventas e inventario en formato PDF o Excel | Disponer de documentación descargable para auditorías y gestión contable |

## Criterios de aceptación

- **Formato y rango:** en Administrar → Dashboard se elige el periodo (mismos filtros del dashboard) y se pulsa "Exportar a PDF" o "Exportar a Excel".
- **Generación y descarga:** el archivo se genera en el navegador a partir de `GET /api/dashboard/reporte` (solo administrador) y se descarga automáticamente.
- **Sin datos:** si el rango no tiene ventas completadas se muestra "No hay registros disponibles para el periodo seleccionado" y no se descarga nada.

## Contenido del informe

- **Resumen:** ingresos, pedidos completados, unidades vendidas y clientes registrados.
- **Pedidos completados** (estado `pagado`) del periodo: orden, fecha (hora de Colombia), cliente, ciudad, unidades, subtotal, envío y total.
- **Productos vendidos** del periodo y **inventario actual** (stock, precio, estado). El inventario es una foto de hoy, no depende del rango.
- Excel: 4 hojas (Resumen, Pedidos, Productos vendidos, Inventario actual). PDF: un documento con las mismas secciones.

## Escenarios (Gherkin)

**Escenario 1: Exportación exitosa a PDF o Excel**
- **Dado que** el administrador está en la sección de reportes
- **Cuando** selecciona un rango válido y pulsa "Exportar a PDF" o "Exportar a Excel"
- **Entonces** el sistema descarga el documento con el resumen de ventas.

**Escenario 2: Exportar un rango sin datos**
- **Dado que** el administrador selecciona un rango sin transacciones
- **Cuando** pulsa "Exportar a PDF" o "Exportar a Excel"
- **Entonces** muestra "No hay registros disponibles para el periodo seleccionado" y cancela la descarga.

## Puesta en marcha

Instalar las nuevas dependencias del frontend (`jspdf`, `jspdf-autotable`, `exceljs`): `cd frontend && npm install`. No requiere migraciones nuevas.
