# Cívico

Aplicação para cadastrar cidadãos brasileiros e pesquisar por nome ou CPF. Usa JavaScript orientado a objetos, Node.js, HTML, CSS e PostgreSQL, sem frameworks.

## 1. Preparar o projeto

Instale o [Node.js](https://nodejs.org/) 24 LTS com npm. A versão mínima do Node é 22.13. Abra no VS Code a pasta que contém `package.json`. Em **Terminal → Novo Terminal**, execute um comando por vez.

```sh
node -v
npm -v
npm ci
npm test
```

O `npm ci` instala as versões registradas em `package-lock.json`. Os testes usam um banco temporário e funcionam sem credenciais do Neon.

## 2. Experimentar sem configuração

```sh
npm run demo
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). O modo de demonstração usa PostgreSQL em memória com PGlite. Os dados desaparecem ao encerrar esse processo. Pressione **Ctrl+C** no terminal antes de iniciar outro modo na mesma porta.

## 3. Usar PostgreSQL no Neon

1. Crie um projeto no [console do Neon](https://console.neon.tech/) e abra **Connect**.
2. Selecione a base de dados e um usuário com permissão para criar tabelas. Habilite **Pooled connection** e copie a URL completa que começa com `postgresql://`.
3. No VS Code, duplique `.env.example` na raiz do projeto e renomeie a cópia para `.env`. Preserve o arquivo de exemplo sem credenciais.
4. Cole a URL entre as aspas de `DATABASE_URL` no `.env`. Mantenha os parâmetros de conexão fornecidos pelo Neon. Salve o arquivo.

```dotenv
DATABASE_URL="postgresql://USUARIO:SENHA@HOST/BANCO?sslmode=require&channel_binding=require"
PORT=3000
```

O valor acima é ilustrativo. Use a URL da sua própria base. Inicie o servidor com o comando abaixo.

```sh
npm start
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). Na primeira execução a aplicação cria a tabela `cidadaos` automaticamente. As próximas execuções reutilizam a tabela. Para reiniciar automaticamente ao editar o código, use `npm run dev`.

Se a porta estiver ocupada, encerre o processo anterior ou altere `PORT` no `.env` e abra o endereço informado no terminal. Se a conexão falhar, confira o nome do arquivo, a URL completa e as permissões do usuário. Reinicie após editar o `.env`.

## 4. Conferir o funcionamento

Use somente dados de teste. O exemplo verifica os dígitos do CPF e não comprova a existência de uma pessoa nem a situação cadastral na Receita Federal.

| Ação | Resultado esperado |
| --- | --- |
| Cadastrar `Ana Cláudia` com `529.982.247-25` em uma base vazia | Mensagem de sucesso, nome e CPF |
| Cadastrar novamente com `52998224725` | Aviso de CPF já cadastrado |
| Informar `111.111.111-11` ou alterar o último dígito do exemplo | CPF inválido |
| Pesquisar `clau` ou `52998224725` | Nome e CPF do cadastro |
| Pesquisar um nome inexistente | Cidadão não encontrado |
| Reiniciar com `npm start` e repetir a pesquisa na mesma base do Neon | Cadastro preservado |

## Organização do código

O arquivo `public/app.js` inicia os formulários de cadastro e consulta. Ambos usam a classe `Formulario` para enviar JSON ao servidor HTTP. A classe `Cadastro` aplica as regras de negócio e delega o acesso ao PostgreSQL ao `RepositorioCidadaos`. O servidor injeta o repositório no construtor do serviço.

| Arquivo | Responsabilidade |
| --- | --- |
| `src/servidor.js` | Conexão, composição dos objetos e inicialização |
| `src/http.js` | Rotas, arquivos públicos, limites de entrada e respostas HTTP |
| `src/dominio/cidadao.js` | Nome completo e construção do cidadão |
| `src/dominio/cpf.js` | Verificação dos dígitos e formatação do CPF |
| `src/dominio/erro-validacao.js` | Indicação do campo inválido e da mensagem de erro |
| `src/cadastro.js` | Cadastro e pesquisa |
| `src/repositorio.js` | Tabela, consultas parametrizadas e tratamento de conflitos |
| `public/app.js` | Inicialização, troca de abas e ajuda |
| `public/campos.js` | Filtros de digitação, máscara e mensagens de validação |
| `public/formulario.js` | Envio, processamento da resposta e exibição dos registros |
| `test/` | Testes de domínio e integração com `node:test` e PGlite |

O navegador e o servidor importam as mesmas classes de domínio. O servidor valida cada cadastro mesmo que a requisição seja enviada diretamente à API.

O CPF é uma chave primária textual de 11 dígitos para preservar zeros à esquerda. O banco garante a unicidade mesmo em requisições simultâneas. A coluna `nome_busca` guarda o nome em minúsculas e sem acentos para a pesquisa parcial. A exibição mantém a grafia original.

### API

Envie o cabeçalho `Content-Type: application/json`. As duas operações recebem dados no corpo da requisição para manter nomes e CPFs fora da URL.

| Método e rota | Corpo de exemplo | Respostas |
| --- | --- | --- |
| `POST /api/cidadaos` | `{"nome":"Ana Cláudia","cpf":"52998224725"}` | 201 ao criar, 400 para dados inválidos, 409 para duplicidade |
| `POST /api/consulta` | `{"termo":"Cláudia"}` | 200 com os registros, 400 para busca vazia, 404 quando não há resultados |

## Privacidade e uso local

A aplicação de demonstração não possui autenticação nem controle de acesso. Use uma base separada, apenas com dados de teste. O servidor escuta na interface local. Nunca publique o arquivo `.env` ou a URL de conexão. O `.gitignore` exclui as credenciais e a pasta `node_modules`.

A fonte DM Sans é distribuída com a licença SIL Open Font License em `public/OFL.txt`.