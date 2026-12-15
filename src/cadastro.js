import { Cidadao } from './dominio/cidadao.js';
import { Cpf } from './dominio/cpf.js';
import { ErroValidacao } from './dominio/erro-validacao.js';

export class CpfDuplicado extends Error {
  constructor() {
    super('Este CPF já está cadastrado.');
  }
}

export class Cadastro {
  constructor(repositorio) {
    this.repositorio = repositorio;
  }

  async cadastrar({ nome, cpf }) {
    const cidadao = new Cidadao(nome, cpf);
    const registro = await this.repositorio.inserir(cidadao);
    if (!registro) throw new CpfDuplicado();
    return registro;
  }

  async pesquisar(termo) {
    const busca = typeof termo === 'string' ? termo.trim().replace(/\s+/g, ' ') : '';
    if (!busca || busca.length > 150) {
      throw new ErroValidacao('termo', 'Informe um nome ou CPF com até 150 caracteres.');
    }
    if (/^[\d.\s-]+$/.test(busca)) {
      return this.repositorio.buscarPorCpf(Cpf.extrairDigitos(busca));
    }
    return this.repositorio.buscarPorNome(busca);
  }
}