# Manual do Memobot

## Abrir em desenvolvimento

Na pasta do projeto, instale as dependências e inicie o app desktop:

```sh
npm install
npm run tauri dev
```

Para abrir apenas a interface no navegador, use `npm run dev`. Essa prévia salva as páginas no `localStorage` do navegador.

## Páginas

- **Criar:** clique em **Nova página** ou use `⌘N` (macOS; `Ctrl+N` também funciona). A página começa como “Sem título”.
- **Criar subpágina:** clique no `＋` ao lado da página que será a página-pai.
- **Pesquisar:** clique em **Buscar** ou use `⌘K` (`Ctrl+K`). A busca considera títulos e conteúdo.
- **Navegar:** selecione uma página na barra lateral; use a seta para recolher ou expandir suas subpáginas.
- **Alternar a barra lateral:** `⌘\` (`Ctrl+\`).

## Escrever e salvar

Edite o título e escreva o conteúdo como Markdown no campo da página. As alterações são salvas automaticamente após uma breve pausa; `⌘S` (`Ctrl+S`) salva imediatamente.

No editor, digite `/` no início de uma página vazia para escolher um bloco, como título, lista, tarefa, citação ou código. Alguns atalhos de Markdown são reconhecidos ao digitar o marcador seguido de espaço: `#`, `##`, `###`, `-`, `1.`, `[]` e `>`.

## Tabelas, gráficos e matemática

Digite `/` em uma linha vazia para inserir um bloco. Clique em **Ler** ou use `⌘E` (`Ctrl+E`) para ver os resultados.

- **Tabelas** com modelos simples, de planejamento e de orçamento. As fórmulas começam com `=`. A primeira linha abaixo do cabeçalho é a linha 1. Use `=B1*C1` ou `=soma(D1:D2)`.
- **Gráficos** de barras, barras horizontais, linhas, área, pizza e rosca. Em cada linha, escreva o rótulo e os valores. Use `Jan: 10; 20` para duas séries e `series: Loja; Site` para nomeá-las.
- **Contas** com porcentagem, variáveis e funções. Use vírgula decimal em `12,5 * 10%` e ponto e vírgula entre argumentos, como em `media(10; 20)`. `total` soma o grupo desde a última linha em branco.
- **Fórmulas** em LaTeX. Use `$x^2$` no texto ou o bloco **Fórmula** para exibir a expressão em destaque.

## Tema

Use o botão de sol/lua na barra superior ou **Claro/Escuro** no rodapé da barra lateral. A escolha fica salva neste app.

## Mini chat com o Memo

Abra pelo mascote no canto inferior direito ou use `⌘J` (`Ctrl+J`). Na engrenagem, conecte sua chave da API da OpenAI; o Memobot guarda a chave no Chaves do macOS. O modelo padrão é `gpt-4.1-mini`. Em desenvolvimento, `OPENAI_API_KEY` e `MEMOBOT_OPENAI_MODEL` também podem ser definidos no ambiente. O uso da API pode gerar cobranças conforme [os preços da OpenAI](https://platform.openai.com/pricing).

Envie com Enter e use Shift+Enter para pular uma linha. Marque **Usar página** para enviar o conteúdo da página aberta à OpenAI junto com a pergunta. As respostas podem ser copiadas ou inseridas na página. Use **Nova conversa** para limpar o histórico do painel.

## Banco local

No macOS, o app e o servidor MCP usam o mesmo banco SQLite:

```text
~/Library/Application Support/Memobot/memobot.db
```

## Conectar o MCP ao Claude

Compile o servidor MCP na pasta do projeto:

```sh
cargo build --release -p memobot-mcp
```

O executável ficará em `target/release/memobot-mcp`. Adicione-o à configuração MCP do Claude Desktop (`claude_desktop_config.json`), usando caminhos absolutos:

```json
{
  "mcpServers": {
    "memobot": {
      "command": "/caminho/absoluto/memobot/target/release/memobot-mcp",
      "env": {
        "MEMOBOT_DB_PATH": "/Users/SEU_USUARIO/Library/Application Support/Memobot/memobot.db"
      }
    }
  }
}
```

Alternativamente, com o Claude CLI instalado, registre o servidor pelo terminal:

```sh
claude mcp add memobot -- /caminho/absoluto/memobot/target/release/memobot-mcp
```

Para usar o mesmo banco do app, configure `MEMOBOT_DB_PATH` também na entrada criada pelo CLI. Reinicie o Claude após atualizar a configuração.
