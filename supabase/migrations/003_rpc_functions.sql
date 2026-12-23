-- ToolMate AI: 003_rpc_functions.sql
-- Transaction-safe rental creation and return processing

CREATE OR REPLACE FUNCTION create_rental_transaction(
  p_shop_id UUID,
  p_customer_id UUID,
  p_rental_number TEXT,
  p_rental_type TEXT,
  p_start_at TIMESTAMPTZ,
  p_expected_return_at TIMESTAMPTZ,
  p_machine_ids UUID[],
  p_rates_paise INTEGER[],
  p_deposits_paise INTEGER[],
  p_subtotal_paise BIGINT,
  p_transport_paise BIGINT,
  p_discount_paise BIGINT,
  p_advance_paise BIGINT,
  p_deposit_held_paise BIGINT,
  p_payment_method TEXT,
  p_pricing_snapshot JSONB,
  p_notes TEXT,
  p_created_by UUID
)
RETURNS UUID AS $$
DECLARE
  v_rental_id UUID;
  v_idx INTEGER;
  v_machine_status TEXT;
  v_total_paise BIGINT;
  v_outstanding_paise BIGINT;
BEGIN
  -- Lock all requested machines to prevent concurrent double-booking
  FOR v_idx IN 1..array_length(p_machine_ids, 1) LOOP
    SELECT status INTO v_machine_status
    FROM machines
    WHERE id = p_machine_ids[v_idx] AND shop_id = p_shop_id AND deleted_at IS NULL
    FOR UPDATE;

    IF v_machine_status IS NULL THEN
      RAISE EXCEPTION 'Machine % not found in shop', p_machine_ids[v_idx];
    END IF;

    IF v_machine_status <> 'available' THEN
      RAISE EXCEPTION 'Machine % is not available (current status: %)', p_machine_ids[v_idx], v_machine_status;
    END IF;
  END LOOP;

  v_total_paise := GREATEST(0, p_subtotal_paise + p_transport_paise - p_discount_paise);
  v_outstanding_paise := GREATEST(0, v_total_paise - p_advance_paise);

  INSERT INTO rentals (
    shop_id, customer_id, rental_number, rental_type, start_at, expected_return_at,
    status, subtotal_paise, transport_charges_paise, discount_paise, total_amount_paise,
    advance_paid_paise, amount_paid_paise, outstanding_paise, deposit_held_paise,
    pricing_snapshot, notes, created_by
  ) VALUES (
    p_shop_id, p_customer_id, p_rental_number, p_rental_type, p_start_at, p_expected_return_at,
    'active', p_subtotal_paise, p_transport_paise, p_discount_paise, v_total_paise,
    p_advance_paise, p_advance_paise, v_outstanding_paise, p_deposit_held_paise,
    p_pricing_snapshot, p_notes, p_created_by
  ) RETURNING id INTO v_rental_id;

  FOR v_idx IN 1..array_length(p_machine_ids, 1) LOOP
    INSERT INTO rental_items (rental_id, machine_id, rate_paise, deposit_paise, status)
    VALUES (v_rental_id, p_machine_ids[v_idx], p_rates_paise[v_idx], p_deposits_paise[v_idx], 'rented');

    UPDATE machines SET status = 'rented' WHERE id = p_machine_ids[v_idx];
  END LOOP;

  IF p_advance_paise > 0 THEN
    INSERT INTO payments (shop_id, rental_id, customer_id, amount_paise, payment_type, payment_method, received_by)
    VALUES (p_shop_id, v_rental_id, p_customer_id, p_advance_paise, 'advance', p_payment_method, p_created_by);
  END IF;

  IF p_deposit_held_paise > 0 THEN
    INSERT INTO security_deposits (shop_id, rental_id, customer_id, amount_paise, status, payment_method)
    VALUES (p_shop_id, v_rental_id, p_customer_id, p_deposit_held_paise, 'held', p_payment_method);
  END IF;

  UPDATE customers
  SET outstanding_balance_paise = outstanding_balance_paise + v_outstanding_paise,
      total_paid_paise = total_paid_paise + p_advance_paise
  WHERE id = p_customer_id;

  RETURN v_rental_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
