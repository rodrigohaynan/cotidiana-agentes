import Anthropic from '@anthropic-ai/sdk';
import { db, json, autorizado, negado } from '../lib/comum.mjs';

const claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODELO = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';

const FERRAMENTAS = {
  buscar_no_cerebro: {
    name: 'buscar_no_cerebro',
    description: 'Busca nos documentos da empresa (o Cérebro). Use antes de responder qualquer coisa sobre a empresa, clientes, produtos, regras ou processos.',
    input_schema: {
      type: 'object',
      properties: { consulta: { type: 'string', description: 'Palavras-chave da busca, em português' } },
      required: ['consulta'],
    },
  },
  emitir_artefato: {
    name: 'emitir_artefato',
    description: 'Salva um entregável pronto (texto de post, contrato, relatório, roteiro, resposta a cliente) na lista de artefatos da empresa.',
    input_schema: {
      type: 'object',
      properties: {
        titulo: { type: 'string' },
        conteudo: { type: 'string', description: 'Conteúdo completo, em markdown' },
      },
      required: ['titulo', 'conteudo'],
    },
  },
};

async function executar(nome, entrada, agente) {
  if (nome === 'buscar_no_cerebro') {
    const { data, error } = await db.rpc('buscar_documentos', { consulta: entrada.consulta, limite: 5 });
    if (error) return `Erro na busca: ${error.message}`;
    if (!data.length) return 'Nada encontrado no Cérebro para essa busca.';
    return data.map((d) => `### ${d.titulo} (${d.pasta})\n${d.trecho}`).join('\n\n');
  }
  if (nome === 'emitir_artefato') {
    const { data, error } = await db
      .from('artefatos')
      .insert({ agente_id: agente.id, titulo: entrada.titulo, conteudo: entrada.conteudo })
      .select('id, titulo')
      .single();
    return error ? `Erro ao salvar: ${error.message}` : `Artefato salvo: "${data.titulo}"`;
  }
  return `Ferramenta desconhecida: ${nome}`;
}

export default async (req) => {
  if (!autorizado(req)) return negado();
  if (req.method !== 'POST') return json({ erro: 'Use POST' }, 405);

  const { agenteId, mensagens } = await req.json();
  const { data: agente, error } = await db.from('agentes').select('*').eq('id', agenteId).single();
  if (error || !agente) return json({ erro: 'Agente não encontrado' }, 404);

  const tools = agente.ferramentas.map((f) => FERRAMENTAS[f]).filter(Boolean);
  const system =
    `${agente.prompt}\n\nVocê é ${agente.nome}, ${agente.cargo}, da área ${agente.area}. ` +
    `Responda sempre em português do Brasil, de forma direta. Hoje é ${new Date().toLocaleDateString('pt-BR')}.`;

  const historico = mensagens.slice(-20).map((m) => ({ role: m.role, content: m.content }));
  const usadas = [];

  for (let volta = 0; volta < 6; volta++) {
    const resp = await claude.messages.create({
      model: MODELO,
      max_tokens: 2048,
      system,
      tools,
      messages: historico,
    });

    if (resp.stop_reason !== 'tool_use') {
      const texto = resp.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
      return json({ resposta: texto, ferramentas: usadas });
    }

    historico.push({ role: 'assistant', content: resp.content });
    const resultados = [];
    for (const bloco of resp.content.filter((b) => b.type === 'tool_use')) {
      usadas.push(bloco.name);
      resultados.push({
        type: 'tool_result',
        tool_use_id: bloco.id,
        content: await executar(bloco.name, bloco.input, agente),
      });
    }
    historico.push({ role: 'user', content: resultados });
  }

  return json({ resposta: 'Não consegui concluir agora. Tente reformular o pedido.', ferramentas: usadas });
};

export const config = { path: '/api/chat' };
