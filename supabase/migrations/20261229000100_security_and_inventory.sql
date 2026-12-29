CREATE OR REPLACE FUNCTION public.is_business_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false);
$$;

REVOKE ALL ON FUNCTION public.is_business_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_business_admin() TO authenticated;

ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materiales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.compras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.producto_pedidos ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.clientes,
  public.materiales,
  public.productos,
  public.compras,
  public.pedidos,
  public.producto_pedidos
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT ON TABLE public.clientes TO authenticated;
GRANT SELECT ON TABLE
  public.materiales,
  public.compras,
  public.pedidos,
  public.producto_pedidos
TO authenticated;
GRANT SELECT ON TABLE public.productos TO authenticated;
GRANT SELECT (id, nombre_producto, stock) ON TABLE public.productos TO anon;

CREATE POLICY "Public can read product stock"
  ON public.productos
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Administrators can read products"
  ON public.productos
  FOR SELECT
  TO authenticated
  USING (public.is_business_admin());

CREATE POLICY "Administrators can read raw materials"
  ON public.materiales
  FOR SELECT
  TO authenticated
  USING (public.is_business_admin());

CREATE POLICY "Administrators can manage customers"
  ON public.clientes
  FOR ALL
  TO authenticated
  USING (public.is_business_admin())
  WITH CHECK (public.is_business_admin());

CREATE POLICY "Administrators can read purchases"
  ON public.compras
  FOR SELECT
  TO authenticated
  USING (public.is_business_admin());

CREATE POLICY "Administrators can read orders"
  ON public.pedidos
  FOR SELECT
  TO authenticated
  USING (public.is_business_admin());

CREATE POLICY "Administrators can read order items"
  ON public.producto_pedidos
  FOR SELECT
  TO authenticated
  USING (public.is_business_admin());

CREATE OR REPLACE FUNCTION public.registrar_compra(
  p_materia_prima_id bigint,
  p_cantidad numeric,
  p_total integer
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_compra_id bigint;
BEGIN
  IF NOT public.is_business_admin() THEN
    RAISE EXCEPTION 'Se requieren permisos de administrador.'
      USING ERRCODE = '42501';
  END IF;

  IF p_cantidad IS NULL OR p_cantidad <= 0 OR p_total IS NULL OR p_total < 0 THEN
    RAISE EXCEPTION 'La cantidad y el total de compra no son válidos.';
  END IF;

  UPDATE public.materiales
  SET cantidad = cantidad + p_cantidad
  WHERE id = p_materia_prima_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'La materia prima seleccionada no existe.';
  END IF;

  INSERT INTO public.compras (materia_prima_id, cantidad_comprada, total)
  VALUES (p_materia_prima_id, p_cantidad, p_total)
  RETURNING id INTO v_compra_id;

  RETURN v_compra_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.registrar_pedido(
  p_cliente_id bigint,
  p_items jsonb,
  p_pago public.estado_pago,
  p_deuda integer
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_line record;
  v_stock smallint;
  v_price integer;
  v_total bigint := 0;
  v_debt integer;
  v_order_id bigint;
BEGIN
  IF NOT public.is_business_admin() THEN
    RAISE EXCEPTION 'Se requieren permisos de administrador.'
      USING ERRCODE = '42501';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'El pedido debe incluir al menos un producto.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_items) AS item(producto_id bigint, cantidad numeric)
    WHERE item.producto_id IS NULL
      OR item.cantidad IS NULL
      OR item.cantidad <= 0
      OR item.cantidad <> trunc(item.cantidad)
  ) THEN
    RAISE EXCEPTION 'Los productos y cantidades del pedido no son válidos.';
  END IF;

  FOR v_line IN
    SELECT item.producto_id, sum(item.cantidad)::bigint AS cantidad
    FROM jsonb_to_recordset(p_items) AS item(producto_id bigint, cantidad numeric)
    GROUP BY item.producto_id
    ORDER BY item.producto_id
  LOOP
    IF v_line.cantidad > 32767 THEN
      RAISE EXCEPTION 'La cantidad solicitada supera el límite permitido.';
    END IF;

    SELECT producto.stock, producto.precio
      INTO v_stock, v_price
    FROM public.productos AS producto
    WHERE producto.id = v_line.producto_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Uno de los productos seleccionados no existe.';
    END IF;

    IF v_stock < v_line.cantidad THEN
      RAISE EXCEPTION 'No hay stock suficiente para el producto %.', v_line.producto_id;
    END IF;

    v_total := v_total + v_line.cantidad * v_price;
    IF v_total > 2147483647 THEN
      RAISE EXCEPTION 'El total del pedido supera el límite permitido.';
    END IF;

    UPDATE public.productos
    SET stock = stock - v_line.cantidad::smallint
    WHERE id = v_line.producto_id;
  END LOOP;

  IF p_pago = 'No'::public.estado_pago THEN
    v_debt := v_total::integer;
  ELSIF p_pago = 'Sí'::public.estado_pago THEN
    v_debt := 0;
  ELSIF p_pago = 'Parcialmente'::public.estado_pago
    AND p_deuda > 0
    AND p_deuda < v_total THEN
    v_debt := p_deuda;
  ELSE
    RAISE EXCEPTION 'El estado de pago o la deuda del pedido no son válidos.';
  END IF;

  INSERT INTO public.pedidos (cliente_id, valor, pago, deuda)
  VALUES (p_cliente_id, v_total::integer, p_pago, v_debt)
  RETURNING id INTO v_order_id;

  INSERT INTO public.producto_pedidos (pedido_id, producto_id, cantidad, precio_unitario)
  SELECT
    v_order_id,
    item.producto_id,
    sum(item.cantidad)::smallint,
    producto.precio
  FROM jsonb_to_recordset(p_items) AS item(producto_id bigint, cantidad numeric)
  JOIN public.productos AS producto ON producto.id = item.producto_id
  GROUP BY item.producto_id, producto.precio;

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_compra(bigint, numeric, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_pedido(bigint, jsonb, public.estado_pago, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_compra(bigint, numeric, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_pedido(bigint, jsonb, public.estado_pago, integer) TO authenticated;
