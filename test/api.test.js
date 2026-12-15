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

function endereco(rota) {
  return 'http://127.0.0.1:' + servidor.address().port + rota;
}

function requisitar(rota, dados) {
  return fetch(endereco(rota), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados)
  });
}

function simularFalhaNoBanco(t, codigo) {
  t.mock.method(console, 'error', () => {});
  t.mock.method(banco, 'query', async () => {
    throw Object.assign(new Error('detalhe interno'), { code: codigo });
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
    assert.equal(resposta.status, 200);
    assert.deepEqual(await resposta.json(), { cidadaos: [ana] });
  }
});

test('busca parcial ignora acentos e maiúsculas e retorna todos os resultados', async () => {
  const outra = { nome: 'Cláudia Costa', cpf: '01234567890' };
  await repositorio.inserir(outra);
  await repositorio.inserir(ana);
  const resposta = await requisitar('/api/consulta', { termo: ' CLAU ' });
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { cidadaos: [ana, outra] });
});

test('rejeita consultas vazias, com tipo inválido ou mais de 150 caracteres', async () => {
  for (const termo of [' ', null, 123, 'a'.repeat(151)]) {
    const resposta = await requisitar('/api/consulta', { termo });
    assert.equal(resposta.status, 400);
    assert.equal((await resposta.json()).campo, 'termo');
  }
});

test('termos inexistentes retornam a mensagem prevista', async () => {
  await repositorio.inserir(ana);
  for (const termo of ['Ausente', '01234567890', '%']) {
    const resposta = await requisitar('/api/consulta', { termo });
    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { mensagem: 'Cidadão não encontrado' });
  }
});

test('consultas apenas com acentos isolados não retornam todos os cidadãos', async () => {
  await repositorio.inserir(ana);
  for (const termo of ['\u0301', '\u0301 \u0302']) {
    const resposta = await requisitar('/api/consulta', { termo });
    assert.equal(resposta.status, 404);
    assert.deepEqual(await resposta.json(), { mensagem: 'Cidadão não encontrado' });
  }
});

test('a página usa as imagens disponíveis em /images', async () => {
  const pagina = await fetch(endereco('/'));
  const html = await pagina.text();
  assert.equal(pagina.status, 200);
  assert.ok(html.includes('href="/images/logo.svg"'));

  for (const caminho of ['/images/logo.svg', '/images/documento.svg']) {
    assert.ok(html.includes('src="' + caminho + '"'), caminho);
    const imagem = await fetch(endereco(caminho));
    assert.equal(imagem.status, 200, caminho);
    assert.match(imagem.headers.get('content-type'), /^image\/svg\+xml/, caminho);
    assert.match(await imagem.text(), /<svg\b/, caminho);
  }
});

test('serve os módulos da interface e do domínio sem expor arquivos internos', async () => {
  const modulos = [
    '/js/app.js', '/js/campos.js', '/js/formulario.js',
    '/dominio/cidadao.js', '/dominio/cpf.js', '/dominio/erro-validacao.js'
  ];

  for (const caminho of modulos) {
    const resposta = await fetch(endereco(caminho));
    assert.equal(resposta.status, 200, caminho);
    assert.match(resposta.headers.get('content-type'), /javascript/, caminho);
  }

  for (const caminho of ['/.env', '/src/servidor.js', '/repositorio.js']) {
    const resposta = await fetch(endereco(caminho));
    assert.equal(resposta.status, 404, caminho);
  }
});

test('retorna 503 se o banco ficar indisponível', async t => {
  simularFalhaNoBanco(t, 'ECONNREFUSED');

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
  simularFalhaNoBanco(t, '42P01');

  const resposta = await requisitar('/api/consulta', { termo: 'Ana' });
  assert.equal(resposta.status, 500);
  assert.deepEqual(await resposta.json(), {
    mensagem: 'Não foi possível concluir a operação. Tente novamente.'
  });
});