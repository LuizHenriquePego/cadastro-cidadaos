export class ErroValidacao extends Error {
  constructor(campo, mensagem) {
    super(mensagem);
    this.campo = campo;
  }
}

export class Cpf {
  constructor(valor) {
    const texto = typeof valor === 'string' ? valor.trim() : '';
    if (!/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(texto)) {
      throw new ErroValidacao('cpf', 'Informe os 11 dígitos do CPF.');
    }

    this.numero = texto.replace(/\D/g, '');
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

  static formatar(digitos) {
    return digitos
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
  }
}

export class Cidadao {
  constructor(nome, cpf) {
    this.nome = Cidadao.validarNome(nome);
    this.cpf = new Cpf(cpf).numero;
  }

  static validarNome(valor) {
    const nome = typeof valor === 'string' ? valor.normalize().trim().replace(/\s+/g, ' ') : '';
    const parte = /^\p{L}[\p{L}\p{M}]*(?:[-'’]\p{L}[\p{L}\p{M}]*)*$/u;
    const partes = nome.split(' ');
    if (partes.length < 2 || !partes.every(item => parte.test(item))) {
      throw new ErroValidacao('nome', 'Informe o nome e o sobrenome, sem números.');
    }
    if (nome.length > 150) {
      throw new ErroValidacao('nome', 'Use até 150 caracteres no nome.');
    }
    return nome;
  }
}
