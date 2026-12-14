import { Cidadao, Cpf, ErroValidacao } from './cidadao.js';

const cadastro = document.querySelector('#cadastro');
const consulta = document.querySelector('#consulta');
const cpf = cadastro.elements.cpf;
const opcoes = document.querySelectorAll('.opcoes button');

document.querySelector('#abrir-ajuda').addEventListener('click', () => {
  document.querySelector('dialog').showModal();
});

for (const botao of opcoes) {
  botao.addEventListener('click', () => {
    for (const opcao of opcoes) {
      const ativa = opcao === botao;
      opcao.setAttribute('aria-pressed', String(ativa));
      document.getElementById(opcao.getAttribute('aria-controls')).hidden = !ativa;
    }
  });
}

function avisar(campo, mensagem = '', valido = false) {
  const aviso = document.getElementById('aviso-' + campo.id);
  campo.setAttribute('aria-invalid', String(Boolean(mensagem) && !valido));
  aviso.classList.toggle('sucesso', valido);
  aviso.textContent = mensagem;
}

function validar(campo) {
  try {
    if (campo === cpf) {
      new Cpf(cpf.value);
      avisar(cpf, 'CPF válido.', true);
    } else if (campo === cadastro.elements.nome) {
      Cidadao.validarNome(campo.value);
      avisar(campo);
    } else if (!campo.value.trim()) {
      avisar(campo, 'Informe um nome ou CPF.');
      return false;
    }
    return true;
  } catch (erro) {
    if (!(erro instanceof ErroValidacao)) throw erro;
    avisar(campo, erro.message);
    return false;
  }
}

cpf.addEventListener('beforeinput', evento => {
  if (!evento.data || !evento.cancelable) return;

  const { value, selectionStart, selectionEnd } = cpf;

  const novoTexto =
    value.slice(0, selectionStart) +
    evento.data +
    value.slice(selectionEnd);

  if (novoTexto.replace(/\D/g, '').length <= 11) return;

  evento.preventDefault();

  if (evento.inputType === 'insertFromPaste') {
    avisar(cpf, 'Colagem recusada. O CPF aceita no máximo 11 dígitos.');
  }
});

function aplicarMascara() {
  const texto = cpf.value;
  const digitos = texto.replace(/\D/g, '');

  // Proteção adicional para preenchimentos automáticos.
  if (digitos.length > 11) {
    cpf.value = '';
    avisar(cpf, 'O CPF aceita no máximo 11 dígitos.');
    return;
  }

  if (/[^\d.\s-]/.test(texto)) {
    validar(cpf);
    return;
  }

  // Preserva a posição do cursor durante a edição.
  const antes = texto.slice(0, cpf.selectionStart).replace(/\D/g, '');

  cpf.value = Cpf.formatar(digitos);

  const posicao = Cpf.formatar(antes).length;
  cpf.setSelectionRange(posicao, posicao);

  if (digitos.length === 11) validar(cpf);
}

function mostrarRegistros(painel, dados) {
  const titulo = document.createElement('strong');
  const lista = dados.cidadaos ?? [dados.cidadao];
  titulo.textContent = dados.mensagem ?? (lista.length === 1
    ? '1 cidadão encontrado'
    : lista.length + ' cidadãos encontrados');
  painel.classList.toggle('sucesso', Boolean(dados.cidadao));
  painel.replaceChildren(titulo);

  for (const cidadao of lista) {
    const linha = document.createElement('p');
    linha.className = 'registro';
    const documento = document.createElement('span');
    documento.textContent = 'CPF ' + Cpf.formatar(cidadao.cpf);
    linha.append(cidadao.nome, documento);
    painel.append(linha);
  }
}

async function enviar(formulario) {
  const campos = [...formulario.querySelectorAll('input')];
  const resultado = formulario.querySelector('.resultado');
  const botao = formulario.querySelector('button');
  const invalidos = campos.filter(campo => !validar(campo));
  if (invalidos.length) {
    invalidos[0].focus();
    return;
  }

  const dados = Object.fromEntries(new FormData(formulario));
  const destino = formulario === cadastro ? '/api/cidadaos' : '/api/consulta';
  resultado.classList.remove('sucesso');
  resultado.textContent = 'Aguarde…';
  botao.disabled = true;
  campos.forEach(campo => { campo.readOnly = true; });
  try {
    const resposta = await fetch(destino, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dados)
    });
    const corpo = await resposta.json();
    if (!resposta.ok) {
      resultado.textContent = corpo.campo ? '' : corpo.mensagem;
      if (corpo.campo) avisar(formulario.elements[corpo.campo], corpo.mensagem);
      return;
    }

    if (formulario === cadastro) {
      cadastro.reset();
      avisar(cpf);
    }
    mostrarRegistros(resultado, corpo);
  } catch {
    resultado.textContent = 'Não foi possível falar com o servidor. Tente novamente.';
  } finally {
    botao.disabled = false;
    campos.forEach(campo => { campo.readOnly = false; });
    if (!formulario.hidden && resultado.textContent) {
      resultado.scrollIntoView({ block: 'nearest' });
    }
  }
}

for (const formulario of [cadastro, consulta]) {
  formulario.addEventListener('input', evento => {
    formulario.querySelector('.resultado').replaceChildren();
    avisar(evento.target);
    if (evento.target === cpf) aplicarMascara();
  });
  formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    enviar(formulario);
  });
}

function restringirCaracteres(campo, proibidos, mensagem) {
  let anterior = '';

  campo.addEventListener('beforeinput', evento => {
    if (evento.isComposing || !evento.cancelable || !evento.data) return;

    if (proibidos.test(evento.data)) {
      evento.preventDefault();
      avisar(campo, mensagem);
    }
  });

  // Proteção adicional para preenchimentos automáticos.
  function conferir() {
    if (proibidos.test(campo.value)) {
      campo.value = anterior;
      avisar(campo, mensagem);
    } else {
      anterior = campo.value;
    }
  }

  cadastro.addEventListener('input', evento => {
    if (evento.target === campo && !evento.isComposing) conferir();
  });

  campo.addEventListener('compositionend', conferir);

  cadastro.addEventListener('reset', () => {
    anterior = '';
  });
}

restringirCaracteres(
  cadastro.elements.nome,
  /[^\p{L}\p{M}\s'’-]/u,
  'Use apenas letras, espaços, hífens ou apóstrofos.'
);

restringirCaracteres(
  cpf,
  /[^\d.\s-]/,
  'Use apenas números, pontos ou hífen no CPF.'
);