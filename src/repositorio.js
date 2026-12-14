function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export class RepositorioCidadaos {
  constructor(banco) {
    this.banco = banco;
  }

  async inicializar() {
    await this.banco.query(`
      CREATE TABLE IF NOT EXISTS cidadaos (
        cpf TEXT PRIMARY KEY CHECK (cpf ~ '^[0-9]{11}$'),
        nome VARCHAR(150) NOT NULL,
        nome_busca TEXT NOT NULL
      )
    `);
  }

  async inserir({ nome, cpf }) {
    const resultado = await this.banco.query(`
      INSERT INTO cidadaos (nome, cpf, nome_busca) VALUES ($1, $2, $3)
      ON CONFLICT (cpf) DO NOTHING
      RETURNING nome, cpf
    `, [nome, cpf, normalizar(nome)]);
    return resultado.rows[0];
  }

  async buscarPorCpf(cpf) {
    const resultado = await this.banco.query(
      'SELECT nome, cpf FROM cidadaos WHERE cpf = $1', [cpf]
    );
    return resultado.rows;
  }

  async buscarPorNome(nome) {
    const resultado = await this.banco.query(`
      SELECT nome, cpf FROM cidadaos
      WHERE strpos(nome_busca, $1) > 0
      ORDER BY nome_busca, cpf
    `, [normalizar(nome)]);
    return resultado.rows;
  }
}
