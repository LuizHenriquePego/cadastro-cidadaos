import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { Cadastro } from '../src/cadastro.js';
import { RepositorioCidadaos } from '../src/repositorio.js';
import { criarServidor } from '../src/http.js';

const banco = new PGlite();
const repositorio = new RepositorioCidadaos(banco);
const servidor = criarServidor(new Cadastro(repositorio));
const ana = { nome: 'Ana Cláudia', cpf: '52998224725' };

before(async () => {
  await repositorio.inicializar();
  await new Promise(resolve => servidor.listen(0, '127.0.0.1', resolve));
});

beforeEach(() => banco.query('DELETE FROM cidadaos'));

after(async () => {
  await new Promise(resolve => servidor.close(resolve));
  await banco.close();
});

function requisitar(rota, dados) {
  const origem = 'http://127.0.0.1:' + servidor.address().port;
  return fetch(origem + rota, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
}

test('cadastro retorna o nome, CPF e a mensagem de sucesso', async () => {
  const resposta = await requisitar('/api/cidadaos', ana);
  assert.equal(resposta.status, 201);
  assert.deepEqual(await resposta.json(), {
    mensagem: 'Cidadão cadastrado com sucesso!',
    cidadao: ana
  });
});

test('a API valida os dados mesmo sem o navegador', async () => {
  for (const dados of [{}, { nome: 'Ana' }, { ...ana, cpf: '00000000000' }, { cpf: ana.cpf }]) {
    const resposta = await requisitar('/api/cidadaos', dados);
    assert.equal(resposta.status, 400);
  }
  assert.deepEqual(await repositorio.buscarPorCpf(ana.cpf), []);
});

test('duas requisições concorrentes para o mesmo CPF geram apenas um registro', async () => {
  const respostas = await Promise.all([
    requisitar('/api/cidadaos', ana),
    requisitar('/api/cidadaos', { ...ana, cpf: '529.982.247-25' })
  ]);
  assert.deepEqual(respostas.map(r => r.status).sort(), [201, 409]);
  assert.deepEqual(await repositorio.buscarPorCpf(ana.cpf), [ana]);
});

test('busca pelo CPF completo com e sem pontuação', async () => {
  await repositorio.inserir(ana);
  for (const termo of [ana.cpf, '529.982.247-25']) {
    const resposta = await requisitar('/api/consulta', { termo });
    assert.deepEqual(await resposta.json(), { cidadaos: [ana] });
  }
});

test('busca parcial ignora acentos e maiúsculas e retorna todos os resultados', async () => {
  const outra = { nome: 'Cláudia Costa', cpf: '01234567890' };
  await repositorio.inserir(outra);
  await repositorio.inserir(ana);
  const resposta = await requisitar('/api/consulta', { termo: ' CLAU ' });
  assert.deepEqual(await resposta.json(), { cidadaos: [ana, outra] });
});

test('busca vazia é inválida e termos inexistentes retornam a mensagem prevista', async () => {
  await repositorio.inserir(ana);
  assert.equal((await requisitar('/api/consulta', { termo: ' ' })).status, 400);
  for (const termo of ['Ausente', '01234567890', '%']) {
    const resposta = await requisitar('/api/consulta', { termo });
    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { mensagem: 'Cidadão não encontrado' });
  }
});

test('serve os módulos da interface e do domínio sem expor arquivos internos', async () => {
  const origem = 'http://127.0.0.1:' + servidor.address().port;
  const modulos = [
    '/app.js', '/campos.js', '/formulario.js',
    '/dominio/cidadao.js', '/dominio/cpf.js', '/dominio/erro-validacao.js'
  ];

  for (const caminho of modulos) {
    const resposta = await fetch(origem + caminho);
    assert.equal(resposta.status, 200, caminho);
    assert.match(resposta.headers.get('content-type'), /javascript/, caminho);
  }

  for (const caminho of ['/.env', '/src/servidor.js', '/repositorio.js']) {
    const resposta = await fetch(origem + caminho);
    assert.equal(resposta.status, 404, caminho);
  }
});

test('retorna 503 se o banco ficar indisponível', async t => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(banco, 'query', async () => {
    throw Object.assign(new Error('detalhe interno'), { code: 'ECONNREFUSED' });
  });

  for (const [rota, dados] of [
    ['/api/cidadaos', ana],
    ['/api/consulta', { termo: 'Ana' }]
  ]) {
    const resposta = await requisitar(rota, dados);
    assert.equal(resposta.status, 503);
    assert.deepEqual(await resposta.json(), {
      mensagem: 'Banco de dados temporariamente indisponível. Tente novamente em instantes.'
    });
  }
});

test('preserva o erro 500 para falhas de SQL', async t => {
  t.mock.method(console, 'error', () => {});
  t.mock.method(banco, 'query', async () => {
    throw Object.assign(new Error('detalhe interno'), { code: '42P01' });
  });

  const resposta = await requisitar('/api/consulta', { termo: 'Ana' });
  assert.equal(resposta.status, 500);
  assert.deepEqual(await resposta.json(), {
    mensagem: 'Não foi possível concluir a operação. Tente novamente.'
  });
});