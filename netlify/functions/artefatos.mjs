import { db, json, autorizado, negado } from '../lib/comum.mjs';

export default async (req) => {
  if (!autorizado(req)) return negado();
  const { data, error } = await db
    .from('artefatos')
    .select('id, titulo, conteudo, criado_em, agentes(nome, cargo)')
    .order('criado_em', { ascending: false })
    .limit(50);
  return error ? json({ erro: error.message }, 500) : json(data);
};

export const config = { path: '/api/artefatos' };
