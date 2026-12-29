# Chorizos Internacionales

Aplicación web en Next.js y TypeScript para consultar existencias de productos y administrar materia prima, clientes, pedidos y compras usando Supabase.

## Requisitos

- Node.js 20.9 o posterior
- Proyecto Supabase con el esquema entregado, incluido el enum `public.estado_pago` con los valores `Sí`, `No` y `Parcialmente`
- Cuenta del administrador existente en Supabase Auth

## Configuración

1. Copia `.env.example` a `.env.local` y completa la URL del proyecto Supabase y su clave pública (publishable/anon). Usa la URL del proyecto, no la URL `/rest/v1/`. No agregues claves `service_role` al frontend.
2. Ejecuta `supabase/migrations/20261229000100_security_and_inventory.sql` en el SQL Editor de Supabase después de crear las tablas del esquema.
3. En Authentication, edita la cuenta administradora y agrega `{"role":"admin"}` a **App Metadata**. No uses User Metadata para asignar el rol.
4. Deshabilita los registros públicos en Authentication → Settings. La aplicación no tiene flujo de registro de usuarios.
5. Inicia el servidor:

   ```bash
   npm install
   npm run dev
   ```

Visita `http://localhost:3000`. Las personas sin sesión sólo pueden leer nombre y stock de productos. Las operaciones administrativas requieren el rol `admin`; Row Level Security vuelve a validar el acceso en la base de datos. Registrar una compra aumenta la existencia de materia prima y registrar un pedido crea sus líneas y descuenta los paquetes en una única transacción.

La migración concede permisos específicos y crea políticas para estas tablas. Si ya configuraste políticas propias para ellas, revísalas antes de ejecutarla: las políticas RLS permisivas existentes también pueden ampliar el acceso.
