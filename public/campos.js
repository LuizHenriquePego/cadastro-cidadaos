import { Cidadao } from './dominio/cidadao.js';
import { Cpf } from './dominio/cpf.js';
import { ErroValidacao } from './dominio/erro-validacao.js';

export function avisar(campo, mensagem = '', valido = false) {
  const aviso = document.getElementById('aviso-' + campo.id);
  campo.setAttribute('aria-invalid', String(Boolean(mensagem) && !valido));
  aviso.classList.toggle('sucesso', valido);
  aviso.textContent = mensagem;
}

export function validar(campo) {
  try {
    if (campo.name === 'cpf') {
      new Cpf(campo.value);
      avisar(campo, 'CPF válido.', true);
    } else if (campo.name === 'nome') {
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

function aplicarMascara(campo) {
  const texto = campo.value;
  const digitos = Cpf.extrairDigitos(texto);

  if (digitos.length > 11) {
    campo.value = '';
    avisar(campo, 'O CPF aceita no máximo 11 dígitos.');
    return;
  }

  // Conta os dígitos à esquerda para preservar o cursor durante a edição.
  const antes = Cpf.extrairDigitos(texto.slice(0, campo.selectionStart));
  campo.value = Cpf.formatar(digitos);
  const posicao = Cpf.formatar(antes).length;
  campo.setSelectionRange(posicao, posicao);

  if (digitos.length === 11) validar(campo);
}

function limitarCpf(evento) {
  if (evento.defaultPrevented || !evento.data || !evento.cancelable || evento.isComposing) return;

  const campo = evento.target;
  const { value, selectionStart, selectionEnd } = campo;
  const texto = value.slice(0, selectionStart) + evento.data + value.slice(selectionEnd);
  if (Cpf.extrairDigitos(texto).length <= 11) return;

  evento.preventDefault();
  if (evento.inputType === 'insertFromPaste') {
    avisar(campo, 'Colagem recusada. O CPF aceita no máximo 11 dígitos.');
  }
}

function ajustarExclusaoCpf(evento) {
  const campo = evento.target;
  const posicao = campo.selectionStart;
  if (evento.isComposing || posicao !== campo.selectionEnd) return;

  // Inclui o separador na seleção para apagar o dígito ao lado dele.
  if (evento.inputType === 'deleteContentForward' && /[.-]/.test(campo.value[posicao])) {
    campo.setSelectionRange(posicao, posicao + 2);
  } else if (evento.inputType === 'deleteContentBackward' && /[.-]/.test(campo.value[posicao - 1])) {
    campo.setSelectionRange(posicao - 2, posicao);
  }
}

function configurarEntrada(campo, proibidos, mensagem, formatar) {
  let anterior = campo.value;

  campo.addEventListener('beforeinput', evento => {
    if (evento.isComposing || !evento.cancelable || !evento.data) return;
    if (proibidos.test(evento.data)) {
      evento.preventDefault();
      avisar(campo, mensagem);
    }
  });

  // O navegador pode preencher o campo sem disparar um evento cancelável.
  function conferir() {
    if (proibidos.test(campo.value)) {
      campo.value = anterior;
      avisar(campo, mensagem);
      return;
    }
    avisar(campo);
    formatar?.(campo);
    anterior = campo.value;
  }

  campo.addEventListener('input', evento => {
    if (!evento.isComposing) conferir();
  });
  campo.addEventListener('compositionend', conferir);
  campo.form.addEventListener('reset', () => {
    anterior = '';
    avisar(campo);
  });
}

export function configurarCadastro(formulario) {
  const { nome, cpf } = formulario.elements;

  configurarEntrada(nome, /[^\p{L}\p{M}\s'’-]/u, 'Use apenas letras, espaços, hífens ou apóstrofos.');
  configurarEntrada(cpf, /[^\d.\s-]/, 'Use apenas números, pontos ou hífen no CPF.', aplicarMascara);

  cpf.addEventListener('beforeinput', limitarCpf);
  cpf.addEventListener('beforeinput', ajustarExclusaoCpf);
}