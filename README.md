# Cívico — Cadastro de cidadãos

[![Testes automatizados](https://github.com/LuizHenriquePego/cadastro-cidadaos/actions/workflows/testes.yml/badge.svg)](https://github.com/LuizHenriquePego/cadastro-cidadaos/actions/workflows/testes.yml)

Fiz este projeto para um desafio de programação. O objetivo era cadastrar cidadãos com nome completo e CPF e permitir a pesquisa pelo nome ou pelo CPF.

O desafio pedia orientação a objetos e não permitia frameworks. Usei o módulo `node:http` do Node.js para criar o servidor e fiz a interface com HTML, CSS e JavaScript.

![Tela de cadastro com o CPF validado](docs/cadastro.png)

## Como rodar

Recomendo o [Node.js](https://nodejs.org/) 24 com npm. A versão mínima é 22.13.

```sh
git clone https://github.com/LuizHenriquePego/cadastro-cidadaos.git
cd cadastro-cidadaos
npm ci
npm run demo
```

Abra <http://127.0.0.1:3000>.

A demonstração usa o PGlite para executar o PostgreSQL em memória. Dá para testar sem configurar o Neon. Os dados são apagados ao encerrar o servidor com `Ctrl+C`.

## Exemplo de uso

1. Em **Novo cadastro**, digite `Ana Cláudia` e `529.982.247-25`. A validação do CPF é automática.
2. Clique em **Cadastrar cidadão**. A tela mostra a mensagem de sucesso, o nome e o CPF.
3. Em **Consultar cidadão**, pesquise por `clau` ou `52998224725`. As duas buscas encontram Ana Cláudia.

Se o CPF já estiver cadastrado, o sistema avisa e impede a duplicação. Quando a consulta não encontra ninguém, aparece **Cidadão não encontrado**.

Use apenas dados de teste. A aplicação não tem login e verifica os dígitos do CPF sem consultar a Receita Federal.

## Como manter os dados no Neon

Depois de instalar as dependências com `npm ci`, encerre a demonstração se ela estiver rodando.

1. Crie um projeto no [Neon](https://console.neon.tech/) e clique em **Connect**.
2. Selecione o banco, ative **Pooled connection** e copie a URL completa.
3. Na raiz do projeto, copie `.env.example` para `.env` e cole a URL entre as aspas de `DATABASE_URL`.

```dotenv
DATABASE_URL="postgresql://USUARIO:SENHA@HOST/BANCO?sslmode=require&channel_binding=require"
PORT=3000
```

A URL acima é um exemplo. Não envie o `.env` para o GitHub, pois ele contém a senha do banco.

```sh
npm start
```

Abra o endereço exibido no terminal. A aplicação cria a tabela `cidadaos` na primeira execução, então o usuário do banco precisa ter essa permissão.

Para reiniciar o servidor automaticamente ao editar o código, use `npm run dev`.

## Como organizei o projeto

- `public/` contém a interface e as imagens.
- `src/dominio/` contém as classes `Cidadao` e `Cpf`, usadas tanto no navegador quanto no servidor.
- `src/http.js` define as rotas `POST /api/cidadaos` e `POST /api/consulta`.
- `src/cadastro.js` reúne as regras de cadastro e pesquisa.
- `src/repositorio.js` concentra as consultas ao PostgreSQL.
- `test/` contém os testes das classes e da API.

Guardei o CPF como texto para preservar os zeros à esquerda. Também usei o CPF como chave primária para evitar cadastros duplicados.

Para permitir a busca sem acentos, salvei uma cópia do nome em minúsculas e sem acentos na coluna `nome_busca`. Assim, quem pesquisa por `clau` encontra `Ana Cláudia` e vê o nome escrito como foi cadastrado.

## Testes

```sh
npm test
```

Usei o `node:test` e um banco temporário com PGlite. Um dos testes envia dois cadastros com o mesmo CPF ao mesmo tempo e confere se apenas um foi salvo.

O GitHub Actions executa os testes a cada push e pull request.

---

A fonte DM Sans é distribuída sob a [SIL Open Font License](public/fonts/OFL.txt).