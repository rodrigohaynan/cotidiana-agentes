import { createClient } from '@supabase/supabase-js';

export const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

export const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

// Senha simples do painel (variável APP_SENHA no Netlify)
export function autorizado(req) {
  const senha = process.env.APP_SENHA;
  return !!senha && req.headers.get('x-senha') === senha;
}

export const negado = () => json({ erro: 'Senha inválida' }, 401);
