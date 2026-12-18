# Cotidiana Agentes

Empresa de agentes de IA — MVP da Cotidiana Soluções.

- **Cérebro**: base de conhecimento em PARA (Projetos, Áreas, Recursos, Arquivo), com busca em português.
- **Agentes**: cada um com nome, cargo e instruções; conversam via Claude e usam `buscar_no_cerebro` e `emitir_artefato`.
- **Artefatos**: entregáveis salvos pelos agentes.

Stack: React (Vite) + Netlify Functions + Supabase + API do Claude.

## Instalar

1. **Supabase**: rode `supabase/schema.sql` no SQL Editor.
2. **Netlify**: importe este repositório e cadastre as variáveis de `.env.example`.
3. Abra o site e entre com a `APP_SENHA`.

Local: `npm install` e `npx netlify dev` (com `.env` preenchido).

## Próximos passos

- Busca por significado (pgvector)
- Upload de PDF/DOCX
- Delegação entre agentes (organograma)
- Integrações (Composio/MCP) e rotinas 24h
