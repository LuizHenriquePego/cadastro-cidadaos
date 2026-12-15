import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { BancoIndisponivel } from './repositorio.js';
import { CpfDuplicado } from './cadastro.js';
import { ErroValidacao } from './dominio/erro-validacao.js';

const arquivos = new Map([
  ['/', ['../public/index.html', 'text/html']],
  ['/css/estilo.css', ['../public/css/estilo.css', 'text/css']],
  ['/js/app.js', ['../public/js/app.js', 'text/javascript']],
  ['/js/campos.js', ['../public/js/campos.js', 'text/javascript']],
  ['/js/formulario.js', ['../public/js/formulario.js', 'text/javascript']],
  ['/dominio/cidadao.js', ['./dominio/cidadao.js', 'text/javascript']],
  ['/dominio/cpf.js', ['./dominio/cpf.js', 'text/javascript']],
  ['/dominio/erro-validacao.js', ['./dominio/erro-validacao.js', 'text/javascript']],
  ['/images/logo.svg', ['../public/images/logo.svg', 'image/svg+xml']],
  ['/images/documento.svg', ['../public/images/documento.svg', 'image/svg+xml']],
  ['/fonts/dm-sans.woff2', ['../public/fonts/dm-sans.woff2', 'font/woff2']]
]);

function json(res, status, dados) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(dados));
}

async function lerDados(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new ErroValidacao(null, 'Envie os dados em JSON.');
  }

  const blocos = [];
  let bytes = 0;
  for await (const bloco of req) {
    bytes += bloco.length;
    if (bytes > 4096) throw new ErroValidacao(null, 'Requisição muito grande.');
    blocos.push(bloco);
  }

  let dados;
  try {
    dados = JSON.parse(Buffer.concat(blocos).toString('utf8'));
  } catch {
    throw new ErroValidacao(null, 'JSON inválido.');
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new ErroValidacao(null, 'Os dados devem ser um objeto JSON.');
  }
  return dados;
}

function responderErro(res, erro) {
  if (erro instanceof ErroValidacao) {
    return json(res, 400, { campo: erro.campo, mensagem: erro.message });
  }
  if (erro instanceof CpfDuplicado) {
    return json(res, 409, { campo: 'cpf', mensagem: erro.message });
  }
  if (erro instanceof BancoIndisponivel) {
    console.error('Banco indisponível.', erro.cause?.code ?? 'Falha de conexão');
    return json(res, 503, { mensagem: erro.message });
  }
  console.error('Erro na requisição.', erro.code ?? erro.name);
  json(res, 500, { mensagem: 'Não foi possível concluir a operação. Tente novamente.' });
}

export function criarServidor(cadastro) {
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; object-src 'none'");
    res.setHeader('Cache-Control', 'no-store');

    try {
      const caminho = req.url.split('?')[0];
      if (req.method === 'GET' && arquivos.has(caminho)) {
        const [arquivo, tipo] = arquivos.get(caminho);
        const conteudo = await readFile(new URL(arquivo, import.meta.url));
        res.writeHead(200, { 'Content-Type': tipo });
        return res.end(conteudo);
      }

      if (req.method === 'POST' && caminho === '/api/cidadaos') {
        const dados = await lerDados(req);
        const cidadao = await cadastro.cadastrar(dados);
        return json(res, 201, { mensagem: 'Cidadão cadastrado com sucesso!', cidadao });
      }

      if (req.method === 'POST' && caminho === '/api/consulta') {
        const { termo } = await lerDados(req);
        const cidadaos = await cadastro.pesquisar(termo);
        if (!cidadaos.length) return json(res, 404, { mensagem: 'Cidadão não encontrado' });
        return json(res, 200, { cidadaos });
      }

      json(res, 404, { mensagem: 'Rota não encontrada.' });
    } catch (erro) {
      responderErro(res, erro);
    }
  });
}