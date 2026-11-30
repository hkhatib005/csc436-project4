import { Router } from 'express';
import { getSupabase } from '../db/supabase.js';
import { HttpError } from '../middleware/errors.js';
import { validateId, validateReservation, validateStatus } from '../validation/reservations.js';
import type { Database } from '../types/database.types.js';

type Reservation = Database['public']['Tables']['reservations']['Row'];
const router = Router();

// Express 5 forwards rejected async handlers to the centralized error handler.
router.get('/', async (req, res) => {
  const status = req.query.status === undefined ? undefined : validateStatus(req.query.status);
  let query = getSupabase().from('reservations').select('*').order('start_time');
  if (status !== undefined) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  const reservations: Reservation[] = data;
  res.status(200).json(reservations);
});

router.get('/:id', async (req, res) => {
  const id = validateId(req.params.id);
  const { data, error } = await getSupabase().from('reservations').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'Reservation not found');
  const reservation: Reservation = data;
  res.status(200).json(reservation);
});

router.post('/', async (req, res) => {
  const reservation: Database['public']['Tables']['reservations']['Insert'] = validateReservation(req.body);
  const { data, error } = await getSupabase().from('reservations').insert(reservation).select().single();
  if (error) throw error;
  res.status(201).json(data);
});

// PUT replaces all five editable fields; id and created_at stay unchanged.
router.put('/:id', async (req, res) => {
  const id = validateId(req.params.id);
  const changes: Database['public']['Tables']['reservations']['Update'] = validateReservation(req.body);
  const { data, error } = await getSupabase().from('reservations').update(changes).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'Reservation not found');
  res.status(200).json(data);
});

router.delete('/:id', async (req, res) => {
  const id = validateId(req.params.id);
  const { data, error } = await getSupabase().from('reservations').delete().eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'Reservation not found');
  res.status(204).end();
});

export default router;
