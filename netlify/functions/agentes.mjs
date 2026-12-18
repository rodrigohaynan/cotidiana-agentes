import { db, json, autorizado, negado } from '../lib/comum.mjs';

export default async (req) => {
  if (!autorizado(req)) return negado();

  if (req.method === 'GET') {
    const { data, error } = await db
      .from('agentes')
      .select('id, nome, cargo, area, prompt, ferramentas')
      .order('criado_em');
    return error ? json({ erro: error.message }, 500) : json(data);
  }

  if (req.method === 'POST') {
    const { nome, cargo, area, prompt } = await req.json();
    if (!nome || !cargo || !prompt) return json({ erro: 'Nome, cargo e instruções são obrigatórios' }, 400);
    const { data, error } = await db
      .from('agentes')
      .insert({ nome, cargo, area: area || 'Geral', prompt })
      .select()
      .single();
    return error ? json({ erro: error.message }, 500) : json(data, 201);
  }

  return json({ erro: 'Método não suportado' }, 405);
};

export const config = { path: '/api/agentes' };
