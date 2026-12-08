# BikeGo — frontend

Tienda web en React + Vite para la API `bike_store`.

## Requisitos y configuración

- Node.js 20.19 o posterior de la serie 20, o 22.12 o posterior. Compruébalo con `node -v`; Vite 7 no admite versiones anteriores de Node 20 o 22.
- Backend ejecutándose en `http://localhost:3000` y base preparada con las migraciones indicadas en [`../README.md`](../README.md). Para actualizar, usa solo esas migraciones aditivas; no ejecutes el esquema de referencia destructivo.
- La URL predeterminada es `http://localhost:3000/api`. Para cambiarla, crea `.env.local` con `VITE_API_URL=http://localhost:3000/api`.

## Ejecutar

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. Para compilar para producción: `npm run build`.

## Si no aparece la tienda

Comprueba `node -v`, ejecuta `npm install` y `npm run dev` dentro de `frontend` y abre la dirección exacta que muestra Vite. Si sigue sin cargar, abre F12 → **Consola**, recarga y copia el primer error rojo completo con el archivo y la línea; incluye también el texto completo de la terminal de Vite desde que lo iniciaste. No incluyas contraseñas ni tokens en las capturas. Si el backend no está disponible la portada debe abrir, pero no podrá mostrar los productos. Si el navegador bloquea el almacenamiento local, sesión y carrito solo se conservarán durante la visita actual.

## Funciones conectadas

- Catálogo de cuatro categorías de bicicletas y ocho categorías de accesorios, con búsqueda, filtros y ficha de producto.
- Selectores de color y talla configurados por producto; el carrito conserva la elección, permite cantidades y elimina cada variante por separado.
- El panel de administración edita las opciones separadas por comas. El campo `talla` existente se conserva y el filtro también contempla `tallas_disponibles`; el stock continúa siendo global por artículo.
- Checkout con formularios simulados para Nequi, PSE, Bancolombia, Visa/Mastercard de prueba y PayPal. Valida formatos ficticios sin conectarse a los proveedores, guardar datos ni cobrar dinero real; no solicita PINes ni contraseñas.
- Registro/login, checkout, historial/detalle de pedidos y administración conectados a la API.

El modo de pago solo crea una marca de demostración en el pedido: no cobra dinero ni debe tratarse como confirmación de una transacción real. Configura contraseñas administrativas solo en el servidor.
