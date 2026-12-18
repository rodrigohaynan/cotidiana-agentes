import { db, json, autorizado, negado } from '../lib/comum.mjs';

const PASTAS = ['Projetos', 'Áreas', 'Recursos', 'Arquivo'];

export default async (req) => {
  if (!autorizado(req)) return negado();
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const q = url.searchParams.get('q');
    if (q) {
      const { data, error } = await db.rpc('buscar_documentos', { consulta: q, limite: 10 });
      return error ? json({ erro: error.message }, 500) : json(data);
    }
    const { data, error } = await db
      .from('documentos')
      .select('id, titulo, pasta, criado_em')
      .order('criado_em', { ascending: false });
    return error ? json({ erro: error.message }, 500) : json(data);
  }

  if (req.method === 'POST') {
    const { titulo, pasta, conteudo } = await req.json();
    if (!titulo?.trim() || !conteudo?.trim()) return json({ erro: 'Título e conteúdo são obrigatórios' }, 400);
    const { data, error } = await db
      .from('documentos')
      .insert({ titulo: titulo.trim(), pasta: PASTAS.includes(pasta) ? pasta : 'Recursos', conteudo })
      .select('id, titulo, pasta, criado_em')
      .single();
    return error ? json({ erro: error.message }, 500) : json(data, 201);
  }

  if (req.method === 'DELETE') {
    const id = url.searchParams.get('id');
    const { error } = await db.from('documentos').delete().eq('id', id);
    return error ? json({ erro: error.message }, 500) : json({ ok: true });
  }

  return json({ erro: 'Método não suportado' }, 405);
};

export const config = { path: '/api/cerebro' };
