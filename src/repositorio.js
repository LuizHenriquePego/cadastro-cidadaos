export class BancoIndisponivel extends Error {}

const falhasDeConexao = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EPIPE',
  'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND', 'EAI_AGAIN',
  '53300', '57P01', '57P02', '57P03'
]);

// O driver pg também informa algumas falhas sem código.
const falhasSemCodigo = new Set([
  'Connection terminated unexpectedly',
  'Connection terminated due to connection timeout',
  'timeout exceeded when trying to connect',
  'timeout expired'
]);

function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export class RepositorioCidadaos {
  constructor(banco) {
    this.banco = banco;
  }

  async #executar(sql, parametros) {
    try {
      return await this.banco.query(sql, parametros);
    } catch (erro) {
      // A classe 08 do PostgreSQL identifica falhas de conexão.
      const indisponivel = falhasDeConexao.has(erro.code)
        || String(erro.code).startsWith('08')
        || (!erro.code && falhasSemCodigo.has(erro.message));

      if (indisponivel) {
        throw new BancoIndisponivel(
          'Banco de dados temporariamente indisponível. Tente novamente em instantes.',
          { cause: erro }
        );
      }
      throw erro;
    }
  }

  async inicializar() {
    await this.#executar(`
      CREATE TABLE IF NOT EXISTS cidadaos (
        cpf TEXT PRIMARY KEY CHECK (cpf ~ '^[0-9]{11}$'),
        nome VARCHAR(150) NOT NULL,
        nome_busca TEXT NOT NULL
      )
    `);
  }

  async inserir({ nome, cpf }) {
    const resultado = await this.#executar(`
      INSERT INTO cidadaos (nome, cpf, nome_busca) VALUES ($1, $2, $3)
      ON CONFLICT (cpf) DO NOTHING
      RETURNING nome, cpf
    `, [nome, cpf, normalizar(nome)]);
    return resultado.rows[0];
  }

  async buscarPorCpf(cpf) {
    const resultado = await this.#executar(
      'SELECT nome, cpf FROM cidadaos WHERE cpf = $1', [cpf]
    );
    return resultado.rows;
  }

  async buscarPorNome(nome) {
    const resultado = await this.#executar(`
      SELECT nome, cpf FROM cidadaos
      WHERE strpos(nome_busca, $1) > 0
      ORDER BY nome_busca, cpf
    `, [normalizar(nome)]);
    return resultado.rows;
  }
}