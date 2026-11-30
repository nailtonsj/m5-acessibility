const URL_SUPABASE = "https://ytjwrewwtcntmkwztlxk.supabase.co";
const CHAVE_PUBLICA = "sb_publishable_JjlnsRLh-guWOflzj552Lw_LBrB7ayL";

const porId = (id) => document.getElementById(id);

const mensagem = porId("mensagem");
const acesso = porId("acesso");
const biblioteca = porId("biblioteca");
const login = porId("login");
const sair = porId("sair");
const formulario = porId("formulario-jogo");
const campos = porId("campos");
const titulo = porId("titulo");
const plataforma = porId("plataforma");
const notas = porId("notas");
const cancelar = porId("cancelar");
const lista = porId("lista");
const resumo = porId("resumo");
const recarregar = porId("recarregar");
const confirmacao = porId("confirmacao");

function informar(texto) {
  mensagem.textContent = texto;
}

function iniciar() {
  if (!window.supabase) {
    informar("Não foi possível carregar a biblioteca do Supabase.");
    return;
  }

  if (URL_SUPABASE.startsWith("COLE_") || CHAVE_PUBLICA.startsWith("COLE_")) {
    informar("Preencha a URL e a chave pública do Supabase no arquivo app.js.");
    return;
  }

  const banco = window.supabase.createClient(URL_SUPABASE, CHAVE_PUBLICA);
  let usuarioId = null;
  let jogoEmEdicao = null;
  let jogoParaExcluir = null;
  let versaoLista = 0;

  function limparFormulario() {
    jogoEmEdicao = null;
    formulario.reset();
    porId("titulo-formulario").textContent = "Cadastrar jogo";
    porId("salvar").textContent = "Cadastrar jogo";
    cancelar.hidden = true;
  }

  function criarBotao(texto, jogo, acao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = texto;
    botao.setAttribute("aria-label", `${texto} ${jogo.titulo}`);
    botao.addEventListener("click", acao);
    return botao;
  }

  function criarItem(jogo) {
    const item = document.createElement("li");
    const nome = document.createElement("h3");
    nome.textContent = jogo.titulo;
    item.append(nome);

    if (jogo.plataforma) {
      const detalhe = document.createElement("p");
      detalhe.textContent = `Plataforma: ${jogo.plataforma}`;
      item.append(detalhe);
    }

    if (jogo.notas) {
      const detalhe = document.createElement("p");
      detalhe.className = "notas";
      detalhe.textContent = jogo.notas;
      item.append(detalhe);
    }

    const acoes = document.createElement("div");
    acoes.className = "acoes";

    const editar = criarBotao("Editar", jogo, () => {
      jogoEmEdicao = jogo.id;
      titulo.value = jogo.titulo;
      plataforma.value = jogo.plataforma;
      notas.value = jogo.notas;
      porId("titulo-formulario").textContent = "Editar jogo";
      porId("salvar").textContent = "Salvar alterações";
      cancelar.hidden = false;
      informar(`Editando ${jogo.titulo}.`);
      titulo.focus();
    });

    const excluir = criarBotao("Excluir", jogo, () => {
      jogoParaExcluir = jogo.id;
      confirmacao.returnValue = "";
      porId("descricao-confirmacao").textContent =
        `Deseja excluir “${jogo.titulo}” da biblioteca?`;
      confirmacao.showModal();
    });

    acoes.append(editar, excluir);
    item.append(acoes);
    return item;
  }

  async function carregarJogos() {
    const versao = ++versaoLista;
    const dono = usuarioId;
    resumo.textContent = "Carregando jogos…";
    recarregar.hidden = true;

    const { data, error } = await banco
      .from("jogos")
      .select("id, titulo, plataforma, notas")
      .eq("usuario_id", dono)
      .order("criado_em", { ascending: false });

    if (versao !== versaoLista || dono !== usuarioId) return;

    if (error) {
      console.error(error);
      resumo.textContent = "Não foi possível atualizar a lista.";
      informar(resumo.textContent);
      recarregar.hidden = false;
      return;
    }

    lista.replaceChildren(...data.map(criarItem));
    resumo.textContent = data.length
      ? `${data.length} ${data.length === 1 ? "jogo cadastrado" : "jogos cadastrados"}.`
      : "Sua biblioteca ainda está vazia.";
  }

  login.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const botao = login.querySelector("button");
    botao.disabled = true;
    informar("Enviando link de acesso…");

    const { error } = await banco.auth.signInWithOtp({
      email: porId("email").value.trim(),
      options: { emailRedirectTo: new URL(".", location.href).href },
    });

    botao.disabled = false;
    if (error) console.error(error);
    informar(
      error
        ? "Não foi possível enviar o link agora. Confira o e-mail e tente novamente."
        : "Confira seu e-mail e abra o link de acesso.",
    );
  });

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const dados = {
      titulo: titulo.value.trim(),
      plataforma: plataforma.value.trim(),
      notas: notas.value.trim(),
    };

    if (!dados.titulo) {
      informar("Digite o título do jogo.");
      titulo.focus();
      return;
    }

    const dono = usuarioId;
    const id = jogoEmEdicao;
    campos.disabled = true;

    const operacao = id
      ? banco.from("jogos").update(dados).eq("id", id).eq("usuario_id", dono)
      : banco.from("jogos").insert({ ...dados, usuario_id: dono });

    const { error } = await operacao.select("id").single();
    campos.disabled = false;

    if (dono !== usuarioId) return;

    if (error) {
      console.error(error);
      informar("Não foi possível salvar o jogo. Tente novamente.");
      titulo.focus();
      return;
    }

    limparFormulario();
    titulo.focus();
    informar(id ? "Alterações salvas." : "Jogo cadastrado.");
    await carregarJogos();
  });

  cancelar.addEventListener("click", () => {
    limparFormulario();
    titulo.focus();
    informar("Edição cancelada.");
  });

  confirmacao.addEventListener("close", async () => {
    const id = jogoParaExcluir;
    jogoParaExcluir = null;
    if (confirmacao.returnValue !== "excluir" || !id || !usuarioId) return;

    const dono = usuarioId;
    const { error } = await banco
      .from("jogos")
      .delete()
      .eq("id", id)
      .eq("usuario_id", dono)
      .select("id")
      .single();

    if (dono !== usuarioId) return;

    if (error) {
      console.error(error);
      informar(
        "Não foi possível excluir o jogo. Atualize a lista e tente novamente.",
      );
      return;
    }

    if (jogoEmEdicao === id) limparFormulario();
    porId("titulo-lista").focus();
    informar("Jogo excluído.");
    await carregarJogos();
  });

  recarregar.addEventListener("click", () => {
    porId("titulo-lista").focus();
    void carregarJogos();
  });

  sair.addEventListener("click", async () => {
    sair.disabled = true;
    const { error } = await banco.auth.signOut();
    sair.disabled = false;

    if (error) {
      console.error(error);
      informar("Não foi possível sair. Tente novamente.");
    }
  });

  banco.auth.onAuthStateChange((evento, sessao) => {
    const novoUsuario = sessao?.user.id ?? null;
    if (evento !== "INITIAL_SESSION" && novoUsuario === usuarioId) return;

    usuarioId = novoUsuario;
    versaoLista++;
    lista.replaceChildren();
    limparFormulario();
    acesso.hidden = Boolean(usuarioId);
    biblioteca.hidden = !usuarioId;
    informar(
      usuarioId ? "Você entrou na sua biblioteca." : "Entre com seu e-mail.",
    );

    if (usuarioId) {
      setTimeout(() => {
        if (usuarioId === novoUsuario) void carregarJogos();
      }, 0);
    } else if (evento === "SIGNED_OUT") {
      porId("email").focus();
    }
  });
}

iniciar();
