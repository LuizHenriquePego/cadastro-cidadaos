import pg from 'pg';
import { Cadastro } from './cadastro.js';
import { BancoIndisponivel, RepositorioCidadaos } from './repositorio.js';
import { criarServidor } from './http.js';

async function conectar() {
  if (process.argv.includes('--demo')) {
    const { PGlite } = await import('@electric-sql/pglite');
    console.log('Demonstração em memória. Os dados serão apagados ao encerrar.');
    return new PGlite();
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('Preencha DATABASE_URL no arquivo .env ou execute npm run demo.');
    process.exit(1);
  }

  const conexao = new URL(url);
  if (conexao.hostname.endsWith('.neon.tech')) {
    conexao.searchParams.set('sslmode', 'verify-full');
  }
  const pool = new pg.Pool({
    connectionString: conexao.toString(),
    connectionTimeoutMillis: 15000,
    enableChannelBinding: true
  });
  pool.on('error', erro => console.error('Conexão interrompida.', erro.code));
  return pool;
}

const porta = Number(process.env.PORT || 3000);
try {
  const banco = await conectar();
  const repositorio = new RepositorioCidadaos(banco);
  await repositorio.inicializar();
  const servidor = criarServidor(new Cadastro(repositorio));
  servidor.on('error', erro => {
    console.error('Falha ao iniciar o servidor. Confira a porta.', erro.code);
    process.exit(1);
  });
  servidor.listen(porta, '127.0.0.1', () => {
    console.log('Aplicação disponível em http://127.0.0.1:' + porta);
  });
} catch (erro) {
  const orientacoes = {
    ERR_INVALID_URL: 'Confira o formato de DATABASE_URL no .env.',
    '28P01': 'Confira o usuário e a senha do banco.',
    '3D000': 'Confira o nome do banco na URL.',
    '42501': 'Confira as permissões do usuário no banco.'
  };
  const mensagem = erro instanceof BancoIndisponivel
    ? erro.message
    : orientacoes[erro.code] ?? 'Confira a conexão e as permissões do banco.';
  console.error('Falha ao iniciar.', mensagem);
  process.exit(1);
}