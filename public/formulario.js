import { Cpf } from './dominio/cpf.js';
import { avisar, validar } from './campos.js';

export class Formulario {
  constructor(formulario, destino) {
    this.formulario = formulario;
    this.destino = destino;
    this.campos = [...formulario.querySelectorAll('input')];
    this.resultado = formulario.querySelector('.resultado');
    this.botao = formulario.querySelector('button[type="submit"]');

    formulario.addEventListener('input', evento => {
      this.resultado.replaceChildren();
      if (evento.target.name === 'termo') avisar(evento.target);
    });
    formulario.addEventListener('submit', evento => {
      evento.preventDefault();
      this.enviar();
    });
  }

  #aguardar(ocupado) {
    this.botao.disabled = ocupado;
    for (const campo of this.campos) campo.readOnly = ocupado;
  }

  async enviar() {
    if (this.botao.disabled) return;
    const invalidos = this.campos.filter(campo => !validar(campo));
    if (invalidos.length) {
      invalidos[0].focus();
      return;
    }

    const dados = Object.fromEntries(new FormData(this.formulario));
    this.resultado.classList.remove('sucesso');
    this.resultado.textContent = 'Aguarde…';
    this.#aguardar(true);

    try {
      const resposta = await fetch(this.destino, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dados)
      });
      const corpo = await resposta.json();
      if (!resposta.ok) return this.#mostrarErro(corpo);

      this.#mostrarRegistros(corpo);
    } catch {
      this.resultado.textContent = 'Não foi possível falar com o servidor. Tente novamente.';
    } finally {
      this.#aguardar(false);
      if (!this.formulario.hidden && this.resultado.textContent) {
        this.resultado.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  #mostrarErro({ campo, mensagem }) {
    if (campo) {
      this.resultado.replaceChildren();
      avisar(this.formulario.elements[campo], mensagem);
    } else {
      this.resultado.textContent = mensagem;
    }
  }

  #mostrarRegistros(dados) {
    const cadastrou = Boolean(dados.cidadao);
    if (cadastrou) this.formulario.reset();

    const titulo = document.createElement('strong');
    const lista = dados.cidadaos ?? [dados.cidadao];
    titulo.textContent = dados.mensagem ?? (lista.length === 1
      ? '1 cidadão encontrado'
      : lista.length + ' cidadãos encontrados');
    this.resultado.classList.toggle('sucesso', cadastrou);
    this.resultado.replaceChildren(titulo);

    for (const cidadao of lista) {
      const linha = document.createElement('p');
      linha.className = 'registro';
      const documento = document.createElement('span');
      documento.textContent = 'CPF ' + Cpf.formatar(cidadao.cpf);
      linha.append(cidadao.nome, documento);
      this.resultado.append(linha);
    }
  }
}