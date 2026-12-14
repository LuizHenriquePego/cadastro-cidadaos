import { Cpf } from './cpf.js';
import { ErroValidacao } from './erro-validacao.js';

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