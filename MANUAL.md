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
- **Usar modelo:** clique em **Modelos** ou use `⌘⇧N` (`Ctrl+Shift+N`) para criar uma nota diária, reunião ou estudo. A nota diária usa a data local e abre a existente se já foi criada hoje. A página criada é editável como qualquer outra.
- **Pesquisar:** clique em **Buscar** ou use `⌘K` (`Ctrl+K`). A busca considera títulos e conteúdo.
- **Navegar:** selecione uma página na barra lateral; use a seta para recolher ou expandir suas subpáginas.
- **Favoritar:** passe o cursor sobre uma página e clique na estrela. A seção **Favoritos** abre suas páginas mais usadas sem alterar a árvore.
- **Alternar a barra lateral:** `⌘\` (`Ctrl+\`).
- **Lixeira:** mova uma página para a lixeira pelo ícone de lixeira e restaure-a pelo rodapé. Subpáginas, favoritos e capas são preservados.
- **Histórico:** use `↶` no topo para comparar versões e restaurar uma. O histórico agrupa alterações em intervalos de cinco minutos; configure retenção e limite de espaço em **Configurações → Editor**.
- **Importar Markdown:** use **Importar Markdown** para selecionar um ou mais arquivos `.md`. O resumo mostra conflitos; páginas com títulos existentes entram com “(importado)” e nunca substituem páginas.
- **Exportar Markdown:** **Exportar página** inclui suas subpáginas; **Exportar espaço** inclui todas as páginas e modelos locais. Anexos locais viram dados portáteis dentro do Markdown.

## Capas

No topo de uma página, clique em **Escolher…** para usar uma imagem da galeria, enviar um arquivo ou colar um link de imagem. **Adicionar capa** escolhe uma imagem da galeria. Passe o cursor sobre a capa para trocar, ajustar a posição ou remover.

No app desktop, capas e posições ficam no banco local. As imagens enviadas são reduzidas para até 1.600 px no lado maior. Capas por link dependem de o endereço continuar disponível.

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

## Captura rápida

No app desktop aberto, use `⌥⇧Space` para abrir a captura rápida. O atalho pode ser alterado ou desligado em **Configurações → Captura rápida**. Escreva e pressione Enter para salvar na página **Caixa de entrada**; Shift+Enter insere uma nova linha. Fechar a janela mantém o rascunho para a próxima abertura. Não é necessária uma permissão adicional do macOS.

## Mini chat com o Memo

Abra pelo mascote no canto inferior direito ou use `⌘J` (`Ctrl+J`). Clique no nome do provedor no topo do chat. Para OpenAI, Anthropic, Google Gemini, OpenRouter, Groq ou Mistral, salve uma chave de API, escolha o modelo e clique em **Usar este**. Cada chave fica separada no Chaves do macOS. **Testar** envia uma mensagem curta ao modelo e está sujeito à cobrança da API.

Para Ollama ou LM Studio, inicie o servidor no próprio computador e informe o modelo instalado. O endereço deve usar `localhost`, `127.0.0.1` ou `[::1]`.

Assinaturas elegíveis podem fornecer créditos. Primeiro vincule o plano à organização de API no provedor, depois use uma chave dessa organização no Memo. Consulte as condições para [ChatGPT Pro e Business](https://developers.openai.com/api/docs/guides/chatgpt-api-credits) e [Claude Max, Ultra e Team](https://support.claude.com/en/articles/8977456-how-do-i-pay-for-my-claude-api-usage).

Envie com Enter e use Shift+Enter para pular uma linha. **Usar página** anexa o conteúdo da página aberta à próxima mensagem. Você pode copiar ou inserir a resposta na nota. Trocar de provedor inicia uma conversa nova.

## Banco local

No macOS, o app e o servidor MCP usam o mesmo banco SQLite:

```text
~/Library/Application Support/Memobot/memobot.db
```

## Backup e restauração

Em **Configurações → Backup**, escolha uma pasta, defina o intervalo e clique em **Fazer backup agora**. O app cria uma nova pasta `memobot-backup-*` com o snapshot SQLite, um Markdown de restauração e os anexos locais. A cópia do banco é consistente mesmo com o app aberto. O backup automático roda quando o intervalo vence enquanto o app está aberto; **0** em “Manter backups” conserva todas as cópias. Com um limite maior que zero, somente pastas completas criadas pelo Memobot podem ser removidas.

Para recuperar notas e anexos no app, use **Restaurar páginas e anexos** e selecione `memobot-export.md`; o Memobot pede confirmação antes de substituir conteúdo com o mesmo ID. Para recuperar o banco inteiro, feche o app, guarde o banco atual e copie o `memobot.db` do backup para o caminho acima. Depois abra o app e restaure os anexos pelo arquivo Markdown do mesmo backup.

## Uso offline

Criar, editar, pesquisar e consultar notas pelo app funciona sem internet. Provedores de IA remotos precisam de conexão; Ollama e LM Studio usam um serviço local. O servidor MCP roda localmente, mas o Claude precisa de internet para conversar com ele.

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
