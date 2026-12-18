import { useEffect, useRef, useState } from 'react';

const PASTAS = ['Projetos', 'Áreas', 'Recursos', 'Arquivo'];

function useApi(senha, sair) {
  return async (caminho, opcoes = {}) => {
    const r = await fetch(`/api/${caminho}`, {
      ...opcoes,
      headers: { 'content-type': 'application/json', 'x-senha': senha, ...(opcoes.headers || {}) },
    });
    if (r.status === 401) { sair(); throw new Error('Senha inválida'); }
    const dados = await r.json();
    if (!r.ok) throw new Error(dados.erro || 'Erro');
    return dados;
  };
}

export default function App() {
  const [senha, setSenha] = useState(() => localStorage.getItem('senha') || '');
  const [tela, setTela] = useState('agentes');
  const sair = () => { localStorage.removeItem('senha'); setSenha(''); };
  const api = useApi(senha, sair);

  if (!senha) return <Login onEntrar={(s) => { localStorage.setItem('senha', s); setSenha(s); }} />;

  return (
    <div className="app">
      <aside>
        <div className="marca">◉ Cotidiana <b>Agentes</b></div>
        {[['agentes', 'Agentes'], ['cerebro', 'Cérebro'], ['artefatos', 'Artefatos']].map(([id, rotulo]) => (
          <button key={id} className={tela === id ? 'ativo' : ''} onClick={() => setTela(id)}>{rotulo}</button>
        ))}
        <button className="sair" onClick={sair}>Sair</button>
      </aside>
      <main>
        {tela === 'agentes' && <Agentes api={api} />}
        {tela === 'cerebro' && <Cerebro api={api} />}
        {tela === 'artefatos' && <Artefatos api={api} />}
      </main>
    </div>
  );
}

function Login({ onEntrar }) {
  const [s, setS] = useState('');
  return (
    <form className="login" onSubmit={(e) => { e.preventDefault(); s && onEntrar(s); }}>
      <h1>Cotidiana Agentes</h1>
      <input type="password" placeholder="Senha do painel" value={s} onChange={(e) => setS(e.target.value)} autoFocus />
      <button>Entrar</button>
    </form>
  );
}

/* ---------------- CÉREBRO ---------------- */
function Cerebro({ api }) {
  const [docs, setDocs] = useState([]);
  const [busca, setBusca] = useState('');
  const [achados, setAchados] = useState(null);
  const [novo, setNovo] = useState({ titulo: '', pasta: 'Recursos', conteudo: '' });
  const [msg, setMsg] = useState('');

  const carregar = () => api('cerebro').then(setDocs).catch((e) => setMsg(e.message));
  useEffect(() => { carregar(); }, []);

  const lerArquivo = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const texto = await f.text();
    setNovo((n) => ({ ...n, titulo: n.titulo || f.name.replace(/\.[^.]+$/, ''), conteudo: texto }));
  };

  const salvar = async (e) => {
    e.preventDefault();
    try {
      await api('cerebro', { method: 'POST', body: JSON.stringify(novo) });
      setNovo({ titulo: '', pasta: novo.pasta, conteudo: '' });
      setMsg('Guardado no Cérebro ✓');
      carregar();
    } catch (err) { setMsg(err.message); }
  };

  const buscar = async (e) => {
    e.preventDefault();
    setAchados(busca.trim() ? await api(`cerebro?q=${encodeURIComponent(busca)}`) : null);
  };

  const apagar = async (id) => {
    if (!confirm('Apagar este documento?')) return;
    await api(`cerebro?id=${id}`, { method: 'DELETE' });
    carregar();
  };

  return (
    <section>
      <h2>Cérebro</h2>
      <p className="sub">Organizado em PARA. Tudo aqui os agentes consultam antes de responder.</p>

      <form className="card" onSubmit={salvar}>
        <h3>Ensinar algo novo ao Cérebro</h3>
        <div className="linha">
          <input placeholder="Título" value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} />
          <select value={novo.pasta} onChange={(e) => setNovo({ ...novo, pasta: e.target.value })}>
            {PASTAS.map((p) => <option key={p}>{p}</option>)}
          </select>
          <label className="arquivo">Arquivo .txt/.md<input type="file" accept=".txt,.md,.csv" onChange={lerArquivo} hidden /></label>
        </div>
        <textarea rows={6} placeholder="Cole aqui o conteúdo (tabela de preços, regras, FAQ, processos…)" value={novo.conteudo}
          onChange={(e) => setNovo({ ...novo, conteudo: e.target.value })} />
        <div className="linha"><button>Guardar</button><span className="msg">{msg}</span></div>
      </form>

      <form className="linha" onSubmit={buscar}>
        <input placeholder="Buscar memórias — título ou trecho…" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <button>Buscar</button>
      </form>

      {achados ? (
        <div className="lista">
          {achados.length === 0 && <p className="sub">Nada encontrado.</p>}
          {achados.map((d) => (
            <div key={d.id} className="card"><b>{d.titulo}</b> <span className="tag">{d.pasta}</span><p>{d.trecho}</p></div>
          ))}
        </div>
      ) : (
        <div className="pastas">
          {PASTAS.map((p) => (
            <div key={p} className="card">
              <h3>{p} <span className="tag">{docs.filter((d) => d.pasta === p).length}</span></h3>
              {docs.filter((d) => d.pasta === p).map((d) => (
                <div key={d.id} className="doc">{d.titulo}<button className="x" onClick={() => apagar(d.id)}>×</button></div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ---------------- AGENTES + CHAT ---------------- */
function Agentes({ api }) {
  const [agentes, setAgentes] = useState([]);
  const [ativo, setAtivo] = useState(null);
  const [criando, setCriando] = useState(false);

  const carregar = () => api('agentes').then(setAgentes);
  useEffect(() => { carregar(); }, []);

  if (ativo) return <Chat api={api} agente={ativo} voltar={() => setAtivo(null)} />;

  return (
    <section>
      <h2>Monte sua empresa que trabalha 24h</h2>
      <p className="sub">Especialistas prontos. Escolha com quem conversar.</p>
      <div className="grade">
        {agentes.map((a) => (
          <button key={a.id} className="card agente" onClick={() => setAtivo(a)}>
            <span className="onda">∿</span>
            <b>{a.nome}</b><small>{a.cargo}</small>
            <span className="tag">{a.area}</span>
            <span className="conversar">Conversar →</span>
          </button>
        ))}
        <button className="card agente novo" onClick={() => setCriando(true)}>＋<b>Criar agente</b></button>
      </div>
      {criando && <NovoAgente api={api} fechar={() => { setCriando(false); carregar(); }} />}
    </section>
  );
}

function NovoAgente({ api, fechar }) {
  const [a, setA] = useState({ nome: '', cargo: '', area: '', prompt: '' });
  const [erro, setErro] = useState('');
  const salvar = async (e) => {
    e.preventDefault();
    try { await api('agentes', { method: 'POST', body: JSON.stringify(a) }); fechar(); }
    catch (err) { setErro(err.message); }
  };
  return (
    <form className="card" onSubmit={salvar}>
      <h3>Novo agente</h3>
      <div className="linha">
        <input placeholder="Nome (ex.: Lia)" value={a.nome} onChange={(e) => setA({ ...a, nome: e.target.value })} />
        <input placeholder="Cargo (ex.: Copywriter)" value={a.cargo} onChange={(e) => setA({ ...a, cargo: e.target.value })} />
        <input placeholder="Área (ex.: Marketing)" value={a.area} onChange={(e) => setA({ ...a, area: e.target.value })} />
      </div>
      <textarea rows={4} placeholder="Instruções: o que ele faz, como fala, o que nunca deve fazer…" value={a.prompt}
        onChange={(e) => setA({ ...a, prompt: e.target.value })} />
      <div className="linha"><button>Contratar</button><button type="button" className="sec" onClick={fechar}>Cancelar</button><span className="msg">{erro}</span></div>
    </form>
  );
}

function Chat({ api, agente, voltar }) {
  const chave = `chat-${agente.id}`;
  const [msgs, setMsgs] = useState(() => JSON.parse(localStorage.getItem(chave) || '[]'));
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const fim = useRef(null);

  useEffect(() => { localStorage.setItem(chave, JSON.stringify(msgs)); fim.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const enviar = async (e) => {
    e.preventDefault();
    if (!texto.trim() || pensando) return;
    const nova = [...msgs, { role: 'user', content: texto }];
    setMsgs(nova); setTexto(''); setPensando(true);
    try {
      const r = await api('chat', { method: 'POST', body: JSON.stringify({ agenteId: agente.id, mensagens: nova }) });
      setMsgs([...nova, { role: 'assistant', content: r.resposta, ferramentas: r.ferramentas }]);
    } catch (err) {
      setMsgs([...nova, { role: 'assistant', content: `⚠️ ${err.message}` }]);
    } finally { setPensando(false); }
  };

  return (
    <section className="chat">
      <div className="topo">
        <button className="sec" onClick={voltar}>← Agentes</button>
        <div><b>{agente.nome}</b> <small>{agente.cargo}</small></div>
        <button className="sec" onClick={() => setMsgs([])}>Limpar</button>
      </div>
      <div className="mensagens">
        {msgs.length === 0 && <p className="sub">Diga oi para {agente.nome}.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={`bolha ${m.role}`}>
            {m.ferramentas?.length > 0 && <div className="usou">{[...new Set(m.ferramentas)].map((f) => f.replace(/_/g, ' ')).join(' · ')}</div>}
            {m.content}
          </div>
        ))}
        {pensando && <div className="bolha assistant pensando">{agente.nome} está pensando…</div>}
        <div ref={fim} />
      </div>
      <form className="linha entrada" onSubmit={enviar}>
        <input placeholder={`Mensagem para ${agente.nome}…`} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
        <button disabled={pensando}>Enviar</button>
      </form>
    </section>
  );
}

/* ---------------- ARTEFATOS ---------------- */
function Artefatos({ api }) {
  const [itens, setItens] = useState([]);
  const [aberto, setAberto] = useState(null);
  useEffect(() => { api('artefatos').then(setItens); }, []);
  return (
    <section>
      <h2>Artefatos</h2>
      <p className="sub">Entregáveis que os agentes produziram.</p>
      {itens.length === 0 && <p className="sub">Nenhum ainda. Peça a um agente: "salve isso como artefato".</p>}
      <div className="lista">
        {itens.map((a) => (
          <div key={a.id} className="card">
            <div className="linha" onClick={() => setAberto(aberto === a.id ? null : a.id)} style={{ cursor: 'pointer' }}>
              <b>{a.titulo}</b><span className="tag">{a.agentes?.nome || '—'}</span>
              <small>{new Date(a.criado_em).toLocaleString('pt-BR')}</small>
            </div>
            {aberto === a.id && (
              <>
                <pre>{a.conteudo}</pre>
                <button className="sec" onClick={() => navigator.clipboard.writeText(a.conteudo)}>Copiar</button>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
