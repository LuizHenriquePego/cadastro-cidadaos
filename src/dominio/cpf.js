import { ErroValidacao } from './erro-validacao.js';

export class Cpf {
  constructor(valor) {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (!/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(texto)) {
      throw new ErroValidacao('cpf', 'Informe os 11 dígitos do CPF.');
    }

    this.numero = Cpf.extrairDigitos(texto);
    const base = this.numero.slice(0, 9);
    const primeiro = Cpf.#calcularDigito(base);
    const segundo = Cpf.#calcularDigito(base + primeiro);

    if (/^(\d)\1{10}$/.test(this.numero) || this.numero !== base + primeiro + segundo) {
      throw new ErroValidacao('cpf', 'CPF inválido. Confira os dígitos.');
    }
  }

  static #calcularDigito(base) {
    let soma = 0;
    for (let i = 0; i < base.length; i++) {
      soma += Number(base[i]) * (base.length + 1 - i);
    }
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  }

  static extrairDigitos(texto) {
    return texto.replace(/\D/g, '');
  }

  static formatar(digitos) {
    return digitos
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
  }
}