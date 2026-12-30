
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nome, setNome] = useState('');
  const [cadastro, setCadastro] = useState(false);
  const [erro, setErro] = useState('');
  const [historico, setHistorico] = useState([]);
  const [aba, setAba] = useState('nova');

  const [form, setForm] = useState({
    cnpj: '',
    razao: '',
    protestos: 'Pendente de consulta',
    abertura: '',
    qsa: '',
    socio: '',
    total: '',
    ativas: '',
    inativas: '',
    empresas: '',
    endereco: '',
    entrega: '',
    distancia: '',
    site: '',
    titular: '',
    pedido: ''
  });

  const alterar = (campo, valor) => {
    setForm(atual => ({ ...atual, [campo]: valor }));
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function entrar(e) {
    e.preventDefault();
    setErro('');

    const resultado = cadastro
      ? await supabase.auth.signUp({
          email,
          password: senha,
          options: { data: { nome } }
        })
      : await supabase.auth.signInWithPassword({
          email,
          password: senha
        });

    if (resultado.error) {
      setErro(resultado.error.message);
    } else if (cadastro && !resultado.data.session) {
      setErro('Cadastro realizado. Confira seu e-mail para confirmar o acesso.');
    }
  }

  async function sair() {
    await supabase.auth.signOut();
    setSession(null);
  }

  async function carregarHistorico() {
    const { data, error } = await supabase
      .from('analises')
      .select('id,socio,total_empresas,empresas_ativas,empresas_inativas,criado_em,clientes(cnpj,razao_social)')
      .order('criado_em', { ascending: false });

    if (error) {
      setErro(error.message);
      return;
    }

    setHistorico(data || []);
  }

  const chamadas = [
    `${form.cnpj} / ${form.protestos.toLowerCase()} / DATA DE ABERTURA: ${form.abertura || 'PENDENTE'} / ${form.qsa || 'QSA NÃO INFORMADO'}`,

    `O sócio ${form.socio || '[NOME DO SÓCIO]'} possui ${form.total || 'X'} empresas em seu nome, sendo ${form.ativas || 'X'} ativas e ${form.inativas || 'X'} inativas.`,

    form.empresas || 'Não foram detalhadas empresas ativas.',

    form.entrega.trim()
      ? `ENDEREÇO DO CNPJ: ${form.endereco || 'Não informado'} / ENDEREÇO DE ENTREGA: ${form.entrega}${form.distancia ? ` / DISTÂNCIA ATÉ A SUDESTE: ${form.distancia}` : ''}`
      : `Endereço de entrega é o mesmo do CNPJ: ${form.endereco || 'Não informado'}.`,

    `SITE: ${form.site || 'Não informado'} / TITULAR DO DOMÍNIO: ${form.titular || 'Não identificado'}`,

    form.pedido || 'Resumo do pedido pendente.'
  ];

  async function salvar() {
    setErro('');

    if (!form.cnpj.trim()) {
      setErro('Informe o CNPJ do cliente.');
      return;
    }

    const { data: cliente, error: erroCliente } = await supabase
      .from('clientes')
      .upsert({
        cnpj: form.cnpj.trim(),
        razao_social: form.razao || null,
        endereco: form.endereco || null
      }, { onConflict: 'cnpj' })
      .select()
      .single();

    if (erroCliente) {
      setErro(erroCliente.message);
      return;
    }

    const { data: analise, error: erroAnalise } = await supabase
      .from('analises')
      .insert({
        cliente_id: cliente.id,
        usuario_id: session.user.id,
        socio: form.socio,
        total_empresas: Number(form.total) || 0,
        empresas_ativas: Number(form.ativas) || 0,
        empresas_inativas: Number(form.inativas) || 0,
        dados_pesquisa: { ...form }
      })
      .select()
      .single();

    if (erroAnalise) {
      setErro(erroAnalise.message);
      return;
    }

    const { error: erroChamadas } = await supabase
      .from('chamadas')
      .insert(chamadas.map((conteudo, index) => ({
        analise_id: analise.id,
        numero: index + 1,
        conteudo
      })));

    if (erroChamadas) {
      setErro('Análise salva, mas houve erro ao salvar as chamadas: ' + erroChamadas.message);
      return;
    }

    alert('Análise e seis chamadas salvas com sucesso!');
    setAba('historico');
    carregarHistorico();
  }

  if (loading) return <main className="app"><p>Carregando...</p></main>;

  if (!session) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={entrar}>
          <h1>GERADOR BRASCOMM</h1>
          <p>Assistente de análises e orçamentos</p>

          {cadastro && (
            <input
              placeholder="Seu nome"
              value={nome}
              onChange={e => setNome(e.target.value)}
              required
            />
          )}

          <input
            type="email"
            placeholder="E-mail"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Senha"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            required
            minLength={6}
          />

          {erro && <p className="error">{erro}</p>}

          <button type="submit">
            {cadastro ? 'Criar conta' : 'Entrar'}
          </button>

          <button
            type="button"
            className="secondary"
            onClick={() => {
              setCadastro(!cadastro);
              setErro('');
            }}
          >
            {cadastro ? 'Já tenho uma conta' : 'Criar primeiro acesso'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <h1>GERADOR BRASCOMM</h1>
          <p>Análise de clientes e orçamentos</p>
        </div>
        <button className="secondary" onClick={sair}>Sair</button>
      </header>

      <nav className="tabs">
        <button onClick={() => setAba('nova')}>Nova análise</button>
        <button onClick={() => {
          setAba('historico');
          carregarHistorico();
        }}>Histórico geral</button>
      </nav>

      {erro && <p className="error">{erro}</p>}

      {aba === 'nova' && (
        <section className="panel">
          <h2>Cadastro do orçamento</h2>

          <h3>1. Dados cadastrais</h3>
          <input placeholder="CNPJ" value={form.cnpj}
            onChange={e => alterar('cnpj', e.target.value)} />
          <input placeholder="Razão social" value={form.razao}
            onChange={e => alterar('razao', e.target.value)} />
          <input placeholder="Protestos: sem protestos, consta ou pendente"
            value={form.protestos}
            onChange={e => alterar('protestos', e.target.value)} />
          <input placeholder="Data de abertura" value={form.abertura}
            onChange={e => alterar('abertura', e.target.value)} />
          <input placeholder="QSA ou sem QSA" value={form.qsa}
            onChange={e => alterar('qsa', e.target.value)} />

          <h3>2. Empresas do sócio</h3>
          <input placeholder="Nome do sócio" value={form.socio}
            onChange={e => alterar('socio', e.target.value)} />

          <div className="three">
            <input type="number" placeholder="Total"
              value={form.total}
              onChange={e => alterar('total', e.target.value)} />
            <input type="number" placeholder="Ativas"
              value={form.ativas}
              onChange={e => alterar('ativas', e.target.value)} />
            <input type="number" placeholder="Inativas"
              value={form.inativas}
              onChange={e => alterar('inativas', e.target.value)} />
          </div>

          <h3>3. Empresas ativas detalhadas</h3>
          <textarea rows="5"
            placeholder="Informe os dados de cada empresa ativa..."
            value={form.empresas}
            onChange={e => alterar('empresas', e.target.value)} />

          <h3>4. Endereços</h3>
          <input placeholder="Endereço do CNPJ" value={form.endereco}
            onChange={e => alterar('endereco', e.target.value)} />
          <input placeholder="Endereço de entrega (vazio se igual)"
            value={form.entrega}
            onChange={e => alterar('entrega', e.target.value)} />
          <input placeholder="Distância até a Sudeste"
            value={form.distancia}
            onChange={e => alterar('distancia', e.target.value)} />

          <h3>5. Domínio do site</h3>
          <input placeholder="Site do cliente" value={form.site}
            onChange={e => alterar('site', e.target.value)} />
          <input placeholder="Titular do domínio" value={form.titular}
            onChange={e => alterar('titular', e.target.value)} />

          <h3>6. Pedido do cliente</h3>
          <textarea rows="3"
            placeholder="O que o cliente solicitou?"
            value={form.pedido}
            onChange={e => alterar('pedido', e.target.value)} />

          <h3>Prévia das chamadas</h3>
          {chamadas.map((texto, i) => (
            <div className="call" key={i}>
              <strong>{i + 1}ª chamada</strong>
              <p>{texto}</p>
              <button type="button"
                onClick={() => navigator.clipboard.writeText(texto)}>
                Copiar chamada
              </button>
            </div>
          ))}

          <button className="save" onClick={salvar}>
            Salvar análise no histórico
          </button>
        </section>
      )}

      {aba === 'historico' && (
        <section className="panel">
          <h2>Histórico compartilhado</h2>
          <button onClick={carregarHistorico}>Atualizar histórico</button>

          {historico.map(item => (
            <div className="call" key={item.id}>
              <strong>{item.clientes?.razao_social || 'Cliente'}</strong>
              <p>CNPJ: {item.clientes?.cnpj}</p>
              <p>Sócio: {item.socio || 'Não informado'}</p>
              <p>
                Empresas:
