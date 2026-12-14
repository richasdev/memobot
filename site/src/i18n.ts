/** Textos do site. Cada idioma tem as mesmas chaves; o pt-BR é a referência. */
export type Lang = "pt" | "en" | "es" | "ja" | "zh" | "ko" | "ru" | "de" | "fr";

export type Dict = {
  htmlLang: string; label: string;
  nav: { why: string; features: string; install: string; source: string; skip: string; download: string; language: string };
  hero: { kicker: string; title: string; sub: string; download: string; meta: string; source: string };
  demo: { pages: string[]; title: string; menu: string; menuItems: [string, string]; block: string; head: [string, string, string, string]; rows: [string, number, number][]; total: string };
  why: { title: string; lead: string; items: [string, string][] };
  features: { title: string; items: string[]; calc: string; chart: string; chartData: [string, number][] };
  not: { title: string; items: [string, string, string, string, string] };
  faq: { title: string; items: [string, string][] };
  roadmap: { title: string; lead: string; items: string[]; link: string };
  install: { title: string; steps: [string, string][]; note: string };
  story: { chapters: [string, string][]; db: string; demoKicker: string; demoTitle: string; demoSteps: string[]; scroll: string };
  footer: { line: string; license: string };
};

const pt: Dict = {
  htmlLang: "pt-BR", label: "Português",
  nav: { why: "Por quê", features: "Recursos", install: "Instalar", source: "GitHub", skip: "Pular para o conteúdo", download: "Em breve", language: "Idioma" },
  hero: {
    kicker: "Notas para macOS · offline · código aberto",
    title: "Notas no seu Mac.",
    sub: "O Memobot é um caderno no estilo do Notion que funciona sem internet, guarda tudo num banco local e deixa o Claude ler e escrever suas notas quando você quiser.",
    download: "Download para macOS em breve", meta: "macOS 12 ou superior · grátis", source: "Ver o código",
  },
  demo: { pages: ["Diário", "Projetos", "Orçamento"], title: "Orçamento de março", menu: "Blocos", menuItems: ["Título 1", "Tarefa"], block: "Tabela de orçamento", head: ["Item", "Qtd", "Preço", "Total"], rows: [["Café", 2, 8.5], ["Pão", 4, 1.2], ["Leite", 6, 4.99]], total: "Total" },
  why: {
    title: "Por que existe",
    lead: "Apps de notas viraram serviços: conta, assinatura, servidor de outra empresa. Para um caderno pessoal, isso é peso demais.",
    items: [
      ["Funciona offline", "Abre na hora e tudo funciona sem internet. Nenhum servidor precisa responder para você escrever."],
      ["Os dados ficam com você", "As páginas ficam num banco SQLite no seu computador. Sem conta, sem login, sem rastreamento."],
      ["IA só quando você chama", "O Memo, o mascote, conversa com a IA que você escolher: OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral, ou modelos locais com Ollama e LM Studio. A chave fica no Chaves do macOS."],
      ["Feito para o Claude", "Um servidor MCP deixa o Claude buscar, ler, criar e editar suas notas. O app continua offline; só o Claude precisa de internet."],
    ],
  },
  features: {
    title: "O que já faz",
    items: ["Editor em blocos: arraste, reordene e transforme um tipo em outro", "Menu / e atalhos Markdown (#, -, [ ] e crases)", "Páginas e subpáginas numa árvore, com favoritos", "Links entre páginas e backlinks", "Tabelas com fórmulas, como =soma(D1:D3)", "Gráficos de barras, linhas, área, pizza e rosca", "Blocos de contas e fórmulas em LaTeX", "Capas, cores de texto, marca-texto, imagens e anexos", "Templates, lixeira e histórico de versões", "Exportar e importar Markdown", "Backup automático para uma pasta e captura rápida por atalho global", "Tema claro, escuro ou do sistema; busca rápida com ⌘K"],
    calc: "Contas que se recalculam", chart: "Gráficos escritos como texto", chartData: [["Jan", 42], ["Fev", 58], ["Mar", 35], ["Abr", 71], ["Mai", 64]],
  },
  not: { title: "O que ele não faz, de propósito", items: ["Não pede conta.", "As notas ficam no seu Mac por padrão.", "Não mostra anúncios nem coleta uso.", "Não tem colaboração em tempo real: é um caderno pessoal.", "A IA é opcional. Se você escolher um provedor remoto, ele recebe sua mensagem e o histórico recente da conversa; a página só vai junto quando você a anexa."] },
  faq: { title: "Perguntas", items: [["É de graça?", "Sim. O código é aberto e o app não tem plano pago. A IA é opcional: se você usar um provedor pago, a cobrança vem dele, pela sua própria chave."], ["Onde ficam minhas notas?", "Num banco SQLite no seu Mac. Dá para exportar tudo em Markdown a qualquer momento e programar backups automáticos para uma pasta."], ["Preciso de internet?", "Não para escrever. Só a IA na nuvem e o Claude via MCP usam a rede. Modelos locais com Ollama ou LM Studio funcionam offline."], ["Por que não usar o Notion?", "O Notion é ótimo para equipes. O Memobot é para quem quer um caderno pessoal rápido, sem conta e sem depender de um servidor."], ["Funciona no Windows, Linux ou iPhone?", "Por enquanto, só no macOS."]] },
  roadmap: { title: "Em construção", lead: "O desenvolvimento é aberto. Os próximos passos estão nas issues do GitHub.", items: ["Tags e propriedades simples, como status e data", "Tabelas editáveis direto no bloco", "Databases com visualizações: tabela, kanban e calendário", "Busca melhor para textos em japonês", "Sincronização entre os seus dispositivos"], link: "Ver o roadmap" },
  install: { title: "Instalar em três passos", steps: [["Em breve", "a primeira versão para macOS será publicada aqui."], ["Arraste", "o Memobot para a pasta Aplicativos."], ["Abra", "e crie sua primeira página com ⌘N."]], note: "Se o macOS bloquear o app, tente abri-lo primeiro. Se confiar na cópia, consulte Ajustes do Sistema › Privacidade e Segurança › Abrir Mesmo Assim." },
  story: { chapters: [["Um caderno, não um serviço.", "Abre na hora, sem conta e sem internet. Cada página começa com um título; o resto é escrever."], ["Todas as notas ficam no seu Mac.", "As páginas vivem num banco SQLite no seu computador. Exporte tudo em Markdown quando quiser."], ["O Claude entra quando você chama.", "Pelo servidor MCP, o Claude busca, lê e edita as mesmas notas que você vê na tela."]], db: "memobot.db · no seu Mac", demoKicker: "Role para escrever", demoTitle: "Uma página que se escreve enquanto você rola.", demoSteps: ["Digite um título", "Abra o menu /", "Insira uma tabela", "O total se calcula"], scroll: "Role" },
  footer: { line: "Memobot é código aberto.", license: "Feito para quem escreve no próprio computador." },
};

const en: Dict = {
  htmlLang: "en", label: "English",
  nav: { why: "Why", features: "Features", install: "Install", source: "GitHub", skip: "Skip to content", download: "Coming soon", language: "Language" },
  hero: {
    kicker: "Notes for macOS · offline · open source",
    title: "Notes stay on your Mac.",
    sub: "Memobot is a Notion-style notebook that works without internet, keeps everything in a local database, and lets Claude read and write your notes when you ask it to.",
    download: "macOS download coming soon", meta: "macOS 12 or later · free", source: "View the source",
  },
  demo: { pages: ["Journal", "Projects", "Budget"], title: "March budget", menu: "Blocks", menuItems: ["Heading 1", "To-do"], block: "Budget table", head: ["Item", "Qty", "Price", "Total"], rows: [["Coffee", 2, 8.5], ["Bread", 4, 1.2], ["Milk", 6, 4.99]], total: "Total" },
  why: {
    title: "Why it exists",
    lead: "Note apps turned into services: an account, a subscription, another company's server. For a personal notebook, that is too much weight.",
    items: [
      ["Works offline", "Opens instantly and everything works without internet. No server has to answer before you can write."],
      ["Your data stays with you", "Pages live in a SQLite database on your computer. No account, no login, no tracking."],
      ["AI only when you call it", "Memo, the mascot, talks to the AI you choose: OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral, or local models with Ollama and LM Studio. The key stays in the macOS Keychain."],
      ["Built for Claude", "An MCP server lets Claude search, read, create and edit your notes. The app stays offline; only Claude needs internet."],
    ],
  },
  features: {
    title: "What it does today",
    items: ["Block editor: drag, reorder and turn one block type into another", "/ menu and Markdown shortcuts (#, -, [ ] and backticks)", "Pages and subpages in a tree, with favorites", "Links between pages and backlinks", "Tables with formulas, like =sum(D1:D3)", "Bar, line, area, pie and donut charts", "Calculation blocks and LaTeX math", "Covers, text colors, highlights, images and attachments", "Templates, trash and version history", "Markdown export and import", "Automatic backup to a folder and quick capture with a global shortcut", "Light, dark or system theme; quick search with ⌘K"],
    calc: "Math that recalculates", chart: "Charts written as text", chartData: [["Jan", 42], ["Feb", 58], ["Mar", 35], ["Apr", 71], ["May", 64]],
  },
  not: { title: "What it doesn't do, on purpose", items: ["It doesn't ask for an account.", "Notes stay on your Mac by default.", "It doesn't show ads or collect usage.", "No real-time collaboration: it's a personal notebook.", "AI is optional. If you choose a remote provider, it receives your message and recent conversation history; a page is sent only when you attach it."] },
  faq: { title: "Questions", items: [["Is it free?", "Yes. The code is open and there is no paid plan. AI is optional: if you use a paid provider, it bills you directly through your own key."], ["Where are my notes stored?", "In a SQLite database on your Mac. You can export everything as Markdown at any time and schedule automatic backups to a folder."], ["Do I need internet?", "Not to write. Only cloud AI and Claude via MCP use the network. Local models with Ollama or LM Studio work offline."], ["Why not just use Notion?", "Notion is great for teams. Memobot is for people who want a fast personal notebook, with no account and no server in the way."], ["Does it run on Windows, Linux or iPhone?", "For now, macOS only."]] },
  roadmap: { title: "In progress", lead: "Development happens in the open. Next steps are tracked in GitHub issues.", items: ["Tags and simple properties, like status and date", "Tables you edit right in the block", "Databases with views: table, kanban and calendar", "Better search for Japanese text", "Sync between your own devices"], link: "See the roadmap" },
  install: { title: "Install in three steps", steps: [["Coming soon", "the first macOS release will be published here."], ["Drag", "Memobot into Applications."], ["Open", "it and create your first page with ⌘N."]], note: "If macOS blocks the app, try opening it once first. Only if you trust this copy, see System Settings › Privacy & Security › Open Anyway." },
  story: { chapters: [["A notebook, not a service.", "Opens instantly, with no account and no internet. Every page starts with a title; the rest is writing."], ["Every note stays on your Mac.", "Pages live in a SQLite database on your computer. Export everything as Markdown whenever you like."], ["Claude joins when you call it.", "Through the MCP server, Claude searches, reads and edits the same notes you see on screen."]], db: "memobot.db · on your Mac", demoKicker: "Scroll to write", demoTitle: "A page that writes itself as you scroll.", demoSteps: ["Type a title", "Open the / menu", "Insert a table", "The total adds up"], scroll: "Scroll" },
  footer: { line: "Memobot is open source.", license: "Made for people who write on their own computer." },
};

const es: Dict = {
  htmlLang: "es", label: "Español",
  nav: { why: "Por qué", features: "Funciones", install: "Instalar", source: "GitHub", skip: "Saltar al contenido", download: "Próximamente", language: "Idioma" },
  hero: {
    kicker: "Notas para macOS · sin conexión · código abierto",
    title: "Tus notas, en tu Mac.",
    sub: "Memobot es un cuaderno al estilo de Notion que funciona sin internet, guarda todo en una base de datos local y deja que Claude lea y escriba tus notas cuando tú quieras.",
    download: "Descarga para macOS próximamente", meta: "macOS 12 o superior · gratis", source: "Ver el código",
  },
  demo: { pages: ["Diario", "Proyectos", "Presupuesto"], title: "Presupuesto de marzo", menu: "Bloques", menuItems: ["Título 1", "Tarea"], block: "Tabla de presupuesto", head: ["Artículo", "Cant.", "Precio", "Total"], rows: [["Café", 2, 8.5], ["Pan", 4, 1.2], ["Leche", 6, 4.99]], total: "Total" },
  why: {
    title: "Por qué existe",
    lead: "Las apps de notas se volvieron servicios: cuenta, suscripción, servidor de otra empresa. Para un cuaderno personal, es demasiado peso.",
    items: [
      ["Funciona sin conexión", "Abre al instante y todo funciona sin internet. Ningún servidor tiene que responder para que escribas."],
      ["Tus datos se quedan contigo", "Las páginas viven en una base SQLite en tu ordenador. Sin cuenta, sin inicio de sesión, sin rastreo."],
      ["IA solo cuando la llamas", "Memo, la mascota, habla con la IA que elijas: OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral o modelos locales con Ollama y LM Studio. La clave queda en el Llavero de macOS."],
      ["Hecho para Claude", "Un servidor MCP permite que Claude busque, lea, cree y edite tus notas. La app sigue sin conexión; solo Claude necesita internet."],
    ],
  },
  features: {
    title: "Lo que ya hace",
    items: ["Editor de bloques: arrastra, reordena y convierte un tipo en otro", "Menú / y atajos Markdown (#, -, [ ] y comillas invertidas)", "Páginas y subpáginas en un árbol, con favoritos", "Enlaces entre páginas y backlinks", "Tablas con fórmulas, como =suma(D1:D3)", "Gráficos de barras, líneas, área, tarta y anillo", "Bloques de cálculo y fórmulas LaTeX", "Portadas, colores de texto, resaltado, imágenes y adjuntos", "Plantillas, papelera e historial de versiones", "Exportar e importar Markdown", "Copia de seguridad automática en una carpeta y captura rápida con atajo global", "Tema claro, oscuro o del sistema; búsqueda rápida con ⌘K"],
    calc: "Cuentas que se recalculan", chart: "Gráficos escritos como texto", chartData: [["Ene", 42], ["Feb", 58], ["Mar", 35], ["Abr", 71], ["May", 64]],
  },
  not: { title: "Lo que no hace, a propósito", items: ["No pide cuenta.", "Las notas se guardan en tu Mac de forma predeterminada.", "No muestra anuncios ni recoge datos de uso.", "No tiene colaboración en tiempo real: es un cuaderno personal.", "La IA es opcional. Si eliges un proveedor remoto, recibe tu mensaje y el historial reciente de la conversación; la página solo se envía cuando la adjuntas."] },
  faq: { title: "Preguntas", items: [["¿Es gratis?", "Sí. El código es abierto y no hay plan de pago. La IA es opcional: si usas un proveedor de pago, te cobra él directamente, con tu propia clave."], ["¿Dónde se guardan mis notas?", "En una base SQLite en tu Mac. Puedes exportar todo a Markdown cuando quieras y programar copias de seguridad automáticas en una carpeta."], ["¿Necesito internet?", "No para escribir. Solo la IA en la nube y Claude vía MCP usan la red. Los modelos locales con Ollama o LM Studio funcionan sin conexión."], ["¿Por qué no usar Notion?", "Notion es genial para equipos. Memobot es para quien quiere un cuaderno personal rápido, sin cuenta y sin depender de un servidor."], ["¿Funciona en Windows, Linux o iPhone?", "Por ahora, solo en macOS."]] },
  roadmap: { title: "En construcción", lead: "El desarrollo es abierto. Los próximos pasos están en los issues de GitHub.", items: ["Etiquetas y propiedades simples, como estado y fecha", "Tablas editables directamente en el bloque", "Bases de datos con vistas: tabla, kanban y calendario", "Mejor búsqueda para textos en japonés", "Sincronización entre tus dispositivos"], link: "Ver el roadmap" },
  install: { title: "Instalar en tres pasos", steps: [["Próximamente", "la primera versión para macOS se publicará aquí."], ["Arrastra", "Memobot a Aplicaciones."], ["Abre", "la app y crea tu primera página con ⌘N."]], note: "Si macOS bloquea la app, intenta abrirla una vez. Solo si confías en esta copia, consulta Ajustes del Sistema › Privacidad y seguridad › Abrir igualmente." },
  story: { chapters: [["Un cuaderno, no un servicio.", "Se abre al instante, sin cuenta y sin internet. Cada página empieza con un título; lo demás es escribir."], ["Todas las notas se quedan en tu Mac.", "Las páginas viven en una base SQLite en tu ordenador. Exporta todo en Markdown cuando quieras."], ["Claude entra cuando lo llamas.", "Con el servidor MCP, Claude busca, lee y edita las mismas notas que ves en pantalla."]], db: "memobot.db · en tu Mac", demoKicker: "Desplázate para escribir", demoTitle: "Una página que se escribe mientras te desplazas.", demoSteps: ["Escribe un título", "Abre el menú /", "Inserta una tabla", "El total se calcula"], scroll: "Desliza" },
  footer: { line: "Memobot es código abierto.", license: "Hecho para quien escribe en su propio ordenador." },
};

const ja: Dict = {
  htmlLang: "ja", label: "日本語",
  nav: { why: "理由", features: "機能", install: "インストール", source: "GitHub", skip: "本文へスキップ", download: "近日公開", language: "言語" },
  hero: {
    kicker: "macOS 用ノート · オフライン · オープンソース",
    title: "ノートは Mac の中に。",
    sub: "Memobot は Notion のように使えるノートアプリです。インターネットなしで動き、すべてをローカルのデータベースに保存し、頼んだときだけ Claude がノートを読み書きします。",
    download: "macOS 版は近日公開", meta: "macOS 12 以降 · 無料", source: "ソースを見る",
  },
  demo: { pages: ["日記", "プロジェクト", "家計"], title: "3月の家計", menu: "ブロック", menuItems: ["見出し 1", "ToDo"], block: "予算の表", head: ["品目", "数量", "単価", "合計"], rows: [["コーヒー", 2, 8.5], ["パン", 4, 1.2], ["牛乳", 6, 4.99]], total: "合計" },
  why: {
    title: "なぜ作ったか",
    lead: "ノートアプリはサービスになりました。アカウント、サブスクリプション、他社のサーバー。個人のノートには重すぎます。",
    items: [
      ["オフラインで動く", "すぐに開き、インターネットなしですべて使えます。書くためにサーバーの応答を待つ必要はありません。"],
      ["データは手元に", "ページはあなたのコンピューター上の SQLite に保存されます。アカウントもログインも追跡もありません。"],
      ["AI は呼んだときだけ", "マスコットの Memo は、選んだ AI と話します。OpenAI、Anthropic、Gemini、OpenRouter、Groq、Mistral、または Ollama や LM Studio のローカルモデル。キーは macOS のキーチェーンに保管されます。"],
      ["Claude のために", "MCP サーバーで、Claude がノートを検索・閲覧・作成・編集できます。アプリはオフラインのまま。インターネットが必要なのは Claude だけです。"],
    ],
  },
  features: {
    title: "いまできること",
    items: ["ブロックエディター：ドラッグで並べ替え、種類も変換", "/ メニューと Markdown ショートカット（#、-、[ ]、バッククォート）", "ページとサブページのツリー、お気に入り", "ページ間リンクとバックリンク", "=sum(D1:D3) のような数式つきの表", "棒・折れ線・面・円・ドーナツのグラフ", "計算ブロックと LaTeX の数式", "カバー、文字色、マーカー、画像と添付ファイル", "テンプレート、ゴミ箱、バージョン履歴", "Markdown の書き出しと読み込み", "フォルダーへの自動バックアップと、グローバルショートカットでのクイックメモ", "ライト・ダーク・システムのテーマ、⌘K ですばやく検索"],
    calc: "自動で再計算", chart: "テキストで書くグラフ", chartData: [["1月", 42], ["2月", 58], ["3月", 35], ["4月", 71], ["5月", 64]],
  },
  not: { title: "あえて、しないこと", items: ["アカウントを求めません。", "ノートはデフォルトでMacに保存されます。", "広告を出さず、利用データも集めません。", "リアルタイム共同編集はありません。個人のノートです。", "AIは任意です。リモートプロバイダーを選ぶと、メッセージと最近の会話履歴が送信されます。ノートは添付した場合のみ送信されます。"] },
  faq: { title: "よくある質問", items: [["無料ですか？", "はい。コードは公開されていて、有料プランはありません。AI は任意です。有料のプロバイダーを使う場合は、あなたのキーを通じてそのプロバイダーから直接請求されます。"], ["ノートはどこに保存されますか？", "あなたの Mac 上の SQLite データベースです。いつでもすべてを Markdown で書き出せて、フォルダーへの自動バックアップも設定できます。"], ["インターネットは必要ですか？", "書くだけなら不要です。ネットワークを使うのはクラウドの AI と、MCP 経由の Claude だけ。Ollama や LM Studio のローカルモデルはオフラインで動きます。"], ["Notion ではだめなのですか？", "Notion はチームに最適です。Memobot は、アカウントもサーバーもいらない、速い個人用ノートがほしい人のためのものです。"], ["Windows、Linux、iPhone で使えますか？", "今のところ macOS だけです。"]] },
  roadmap: { title: "開発中", lead: "開発はオープンです。次の作業は GitHub の issue にあります。", items: ["タグと、ステータスや日付などのシンプルなプロパティ", "ブロック上で直接編集できる表", "ビュー付きデータベース：表・カンバン・カレンダー", "日本語テキストの検索を改善", "自分のデバイス間での同期"], link: "ロードマップを見る" },
  install: { title: "3 ステップでインストール", steps: [["近日公開", "macOS 向けの最初のバージョンをここで公開します。"], ["ドラッグ", "Memobot をアプリケーションへ。"], ["開く", "⌘N で最初のページを作成。"]], note: "macOS が起動をブロックした場合は、まず一度開いてみてください。この配布元を信頼できる場合のみ、システム設定 › プライバシーとセキュリティ › このまま開くを確認してください。" },
  story: { chapters: [["サービスではなく、ノート。", "アカウントもネットも不要で、すぐ開きます。ページはタイトルから始まり、あとは書くだけ。"], ["ノートはすべて Mac の中に。", "ページはコンピューター上の SQLite データベースに保存されます。いつでも Markdown で書き出せます。"], ["Claude は呼んだときだけ。", "MCP サーバーを通じて、Claude は画面に見えているのと同じノートを検索・閲覧・編集します。"]], db: "memobot.db · あなたの Mac に", demoKicker: "スクロールして書く", demoTitle: "スクロールに合わせて書き進むページ。", demoSteps: ["タイトルを入力", "/ メニューを開く", "表を挿入", "合計を自動計算"], scroll: "スクロール" },
  footer: { line: "Memobot はオープンソースです。", license: "自分のコンピューターで書く人のために。" },
};

const zh: Dict = {
  htmlLang: "zh-CN", label: "中文",
  nav: { why: "为什么", features: "功能", install: "安装", source: "GitHub", skip: "跳到正文", download: "即将推出", language: "语言" },
  hero: {
    kicker: "macOS 笔记 · 离线 · 开源",
    title: "笔记留在你的 Mac。",
    sub: "Memobot 是一款类似 Notion 的笔记本，无需联网即可使用，所有内容保存在本地数据库中，只有在你需要时才让 Claude 读写你的笔记。",
    download: "macOS 版即将推出", meta: "macOS 12 或更高版本 · 免费", source: "查看源代码",
  },
  demo: { pages: ["日记", "项目", "预算"], title: "三月预算", menu: "块", menuItems: ["标题 1", "待办"], block: "预算表", head: ["项目", "数量", "单价", "合计"], rows: [["咖啡", 2, 8.5], ["面包", 4, 1.2], ["牛奶", 6, 4.99]], total: "合计" },
  why: {
    title: "为什么存在",
    lead: "笔记应用变成了服务：账号、订阅、别家公司的服务器。对一本个人笔记本来说，这太重了。",
    items: [
      ["离线可用", "即开即用，没有网络也能正常工作。写字不需要等待任何服务器响应。"],
      ["数据由你掌握", "页面保存在你电脑上的 SQLite 数据库中。无需账号，无需登录，没有追踪。"],
      ["AI 只在你召唤时出现", "吉祥物 Memo 会连接你选择的 AI：OpenAI、Anthropic、Gemini、OpenRouter、Groq、Mistral，或通过 Ollama 和 LM Studio 使用本地模型。密钥保存在 macOS 钥匙串中。"],
      ["为 Claude 而建", "MCP 服务器让 Claude 可以搜索、阅读、创建和编辑你的笔记。应用保持离线，只有 Claude 需要联网。"],
    ],
  },
  features: {
    title: "现在能做什么",
    items: ["块编辑器：拖动排序，并可转换块类型", "/ 菜单和 Markdown 快捷方式（#、-、[ ] 和反引号）", "树状的页面和子页面，支持收藏", "页面链接和反向链接", "带公式的表格，例如 =sum(D1:D3)", "柱状图、折线图、面积图、饼图和环形图", "计算块和 LaTeX 公式", "封面、文字颜色、高亮、图片和附件", "模板、回收站和版本历史", "导出和导入 Markdown", "自动备份到文件夹，并可用全局快捷键快速记录", "浅色、深色或跟随系统的主题；用 ⌘K 快速搜索"],
    calc: "自动重新计算", chart: "用文字写出的图表", chartData: [["1月", 42], ["2月", 58], ["3月", 35], ["4月", 71], ["5月", 64]],
  },
  not: { title: "刻意不做的事", items: ["不需要账号。", "笔记默认保存在你的 Mac 上。", "没有广告，也不收集使用数据。", "没有实时协作：这是一本个人笔记本。", "AI 是可选的。若选择远程服务商，它会收到你的消息和近期对话记录；只有在你附加笔记时，笔记才会发送。"] },
  faq: { title: "常见问题", items: [["免费吗？", "是的。代码开源，没有付费计划。AI 是可选的：如果你使用付费服务商，费用由服务商通过你自己的密钥直接收取。"], ["我的笔记存在哪里？", "存在你 Mac 上的 SQLite 数据库中。你可以随时把所有内容导出为 Markdown，并设置自动备份到某个文件夹。"], ["需要联网吗？", "写作不需要。只有云端 AI 和通过 MCP 连接的 Claude 会使用网络。通过 Ollama 或 LM Studio 运行的本地模型可以离线使用。"], ["为什么不直接用 Notion？", "Notion 很适合团队。Memobot 适合想要一本快速的个人笔记本、不需要账号、也不依赖服务器的人。"], ["支持 Windows、Linux 或 iPhone 吗？", "目前只支持 macOS。"]] },
  roadmap: { title: "开发中", lead: "开发是公开的。接下来的工作记录在 GitHub issues 中。", items: ["标签和简单属性，例如状态和日期", "可直接在块中编辑的表格", "带视图的数据库：表格、看板和日历", "改进日文文本搜索", "在你自己的设备之间同步"], link: "查看路线图" },
  install: { title: "三步安装", steps: [["即将推出", "首个 macOS 版本发布后会显示在这里。"], ["拖动", "把 Memobot 拖到“应用程序”。"], ["打开", "用 ⌘N 创建第一页。"]], note: "如果 macOS 阻止打开，请先尝试打开一次。仅在确认信任此副本时，前往系统设置 › 隐私与安全性 › 仍要打开。" },
  story: { chapters: [["是笔记本，不是服务。", "即开即用，无需账号，无需联网。每页从一个标题开始，剩下的就是写。"], ["所有笔记都留在你的 Mac 上。", "页面保存在你电脑上的 SQLite 数据库里，随时可以导出为 Markdown。"], ["需要时再叫 Claude。", "通过 MCP 服务器，Claude 可以搜索、阅读和编辑你在屏幕上看到的同一批笔记。"]], db: "memobot.db · 在你的 Mac 上", demoKicker: "滚动来书写", demoTitle: "随着滚动自己写下去的一页。", demoSteps: ["输入标题", "打开 / 菜单", "插入表格", "自动算出合计"], scroll: "滚动" },
  footer: { line: "Memobot 是开源软件。", license: "为在自己电脑上写作的人而做。" },
};

const ko: Dict = {
  htmlLang: "ko", label: "한국어",
  nav: { why: "이유", features: "기능", install: "설치", source: "GitHub", skip: "본문으로 건너뛰기", download: "출시 예정", language: "언어" },
  hero: {
    kicker: "macOS용 노트 · 오프라인 · 오픈 소스",
    title: "노트는 내 Mac에.",
    sub: "Memobot은 Notion처럼 쓰는 노트 앱입니다. 인터넷 없이 작동하고, 모든 내용을 로컬 데이터베이스에 저장하며, 원할 때만 Claude가 노트를 읽고 씁니다.",
    download: "macOS 다운로드 출시 예정", meta: "macOS 12 이상 · 무료", source: "소스 보기",
  },
  demo: { pages: ["일기", "프로젝트", "예산"], title: "3월 예산", menu: "블록", menuItems: ["제목 1", "할 일"], block: "예산 표", head: ["항목", "수량", "가격", "합계"], rows: [["커피", 2, 8.5], ["빵", 4, 1.2], ["우유", 6, 4.99]], total: "합계" },
  why: {
    title: "왜 만들었나",
    lead: "노트 앱은 서비스가 되었습니다. 계정, 구독, 다른 회사의 서버. 개인 노트에는 너무 무겁습니다.",
    items: [
      ["오프라인으로 작동", "바로 열리고 인터넷 없이도 모든 기능이 작동합니다. 글을 쓰기 위해 서버 응답을 기다릴 필요가 없습니다."],
      ["데이터는 내 곁에", "페이지는 내 컴퓨터의 SQLite 데이터베이스에 저장됩니다. 계정도, 로그인도, 추적도 없습니다."],
      ["AI는 부를 때만", "마스코트 Memo는 내가 고른 AI와 대화합니다. OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral, 또는 Ollama와 LM Studio의 로컬 모델. 키는 macOS 키체인에 보관됩니다."],
      ["Claude를 위해", "MCP 서버로 Claude가 노트를 검색하고, 읽고, 만들고, 편집할 수 있습니다. 앱은 오프라인 그대로이고 인터넷이 필요한 건 Claude뿐입니다."],
    ],
  },
  features: {
    title: "지금 할 수 있는 것",
    items: ["블록 편집기: 드래그로 순서 변경, 블록 유형 전환", "/ 메뉴와 Markdown 단축키(#, -, [ ], 백틱)", "즐겨찾기가 있는 페이지·하위 페이지 트리", "페이지 간 링크와 백링크", "=sum(D1:D3) 같은 수식이 있는 표", "막대·선·영역·원·도넛 차트", "계산 블록과 LaTeX 수식", "커버, 글자 색, 형광펜, 이미지와 첨부 파일", "템플릿, 휴지통, 버전 기록", "Markdown 내보내기와 가져오기", "폴더로 자동 백업, 전역 단축키로 빠른 메모", "라이트·다크·시스템 테마, ⌘K 빠른 검색"],
    calc: "자동으로 다시 계산", chart: "텍스트로 쓰는 차트", chartData: [["1월", 42], ["2월", 58], ["3월", 35], ["4월", 71], ["5월", 64]],
  },
  not: { title: "일부러 하지 않는 것", items: ["계정을 요구하지 않습니다.", "메모는 기본적으로 Mac에 저장됩니다.", "광고가 없고 사용 데이터도 수집하지 않습니다.", "실시간 공동 편집은 없습니다. 개인 노트입니다.", "AI는 선택 사항입니다. 원격 제공자를 선택하면 메시지와 최근 대화 기록이 전송됩니다. 노트는 직접 첨부한 경우에만 전송됩니다."] },
  faq: { title: "자주 묻는 질문", items: [["무료인가요?", "네. 코드는 공개되어 있고 유료 요금제는 없습니다. AI는 선택 사항이며, 유료 제공업체를 쓰면 내 키를 통해 그 업체가 직접 청구합니다."], ["노트는 어디에 저장되나요?", "내 Mac의 SQLite 데이터베이스에 저장됩니다. 언제든 전체를 Markdown으로 내보낼 수 있고, 폴더로 자동 백업도 설정할 수 있습니다."], ["인터넷이 필요한가요?", "글을 쓰는 데는 필요 없습니다. 네트워크를 쓰는 건 클라우드 AI와 MCP를 통한 Claude뿐입니다. Ollama나 LM Studio의 로컬 모델은 오프라인으로 작동합니다."], ["그냥 Notion을 쓰면 안 되나요?", "Notion은 팀에게 훌륭합니다. Memobot은 계정도 서버도 필요 없는 빠른 개인 노트를 원하는 사람을 위한 앱입니다."], ["Windows, Linux, iPhone에서도 되나요?", "지금은 macOS만 지원합니다."]] },
  roadmap: { title: "개발 중", lead: "개발은 공개적으로 진행됩니다. 다음 작업은 GitHub 이슈에 있습니다.", items: ["태그와 상태·날짜 같은 간단한 속성", "블록에서 바로 편집하는 표", "뷰가 있는 데이터베이스: 표, 칸반, 캘린더", "일본어 텍스트 검색 개선", "내 기기 간 동기화"], link: "로드맵 보기" },
  install: { title: "세 단계로 설치", steps: [["출시 예정", "첫 macOS 버전이 이곳에 공개됩니다."], ["드래그", "Memobot을 응용 프로그램으로."], ["열기", "⌘N으로 첫 페이지 만들기."]], note: "macOS가 앱 실행을 막으면 먼저 한 번 열어 보세요. 이 복사본을 신뢰할 수 있는 경우에만 시스템 설정 › 개인정보 보호 및 보안 › 확인 없이 열기를 확인하세요." },
  story: { chapters: [["서비스가 아니라 노트.", "계정도 인터넷도 없이 바로 열립니다. 모든 페이지는 제목으로 시작하고, 나머지는 쓰기만 하면 됩니다."], ["모든 노트는 내 Mac에.", "페이지는 내 컴퓨터의 SQLite 데이터베이스에 저장됩니다. 언제든 Markdown으로 내보낼 수 있습니다."], ["Claude는 부를 때만.", "MCP 서버를 통해 Claude가 화면에 보이는 바로 그 노트를 검색하고 읽고 편집합니다."]], db: "memobot.db · 내 Mac에", demoKicker: "스크롤해서 쓰기", demoTitle: "스크롤하면 저절로 써지는 페이지.", demoSteps: ["제목 입력", "/ 메뉴 열기", "표 삽입", "합계 자동 계산"], scroll: "스크롤" },
  footer: { line: "Memobot은 오픈 소스입니다.", license: "자기 컴퓨터에서 글을 쓰는 사람을 위해." },
};

const ru: Dict = {
  htmlLang: "ru", label: "Русский",
  nav: { why: "Зачем", features: "Возможности", install: "Установка", source: "GitHub", skip: "Перейти к содержанию", download: "Скоро", language: "Язык" },
  hero: {
    kicker: "Заметки для macOS · офлайн · открытый код",
    title: "Заметки на вашем Mac.",
    sub: "Memobot: блокнот в стиле Notion, который работает без интернета, хранит всё в локальной базе данных и позволяет Claude читать и писать ваши заметки, только когда вы этого хотите.",
    download: "Версия для macOS скоро появится", meta: "macOS 12 и новее · бесплатно", source: "Исходный код",
  },
  demo: { pages: ["Дневник", "Проекты", "Бюджет"], title: "Бюджет на март", menu: "Блоки", menuItems: ["Заголовок 1", "Задача"], block: "Таблица бюджета", head: ["Товар", "Кол.", "Цена", "Итого"], rows: [["Кофе", 2, 8.5], ["Хлеб", 4, 1.2], ["Молоко", 6, 4.99]], total: "Итого" },
  why: {
    title: "Зачем он нужен",
    lead: "Приложения для заметок превратились в сервисы: аккаунт, подписка, сервер чужой компании. Для личного блокнота это слишком тяжело.",
    items: [
      ["Работает офлайн", "Открывается мгновенно, и всё работает без интернета. Чтобы писать, не нужно ждать ответа сервера."],
      ["Данные остаются у вас", "Страницы хранятся в базе SQLite на вашем компьютере. Без аккаунта, без входа, без слежки."],
      ["ИИ только по вашему вызову", "Маскот Memo общается с выбранным вами ИИ: OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral или локальные модели через Ollama и LM Studio. Ключ хранится в связке ключей macOS."],
      ["Сделан для Claude", "MCP-сервер позволяет Claude искать, читать, создавать и редактировать заметки. Приложение остаётся офлайн; интернет нужен только Claude."],
    ],
  },
  features: {
    title: "Что он уже умеет",
    items: ["Блочный редактор: перетаскивание, порядок и смена типа блока", "Меню / и Markdown-сокращения (#, -, [ ] и обратные кавычки)", "Дерево страниц и подстраниц с избранным", "Ссылки между страницами и обратные ссылки", "Таблицы с формулами, например =sum(D1:D3)", "Столбчатые, линейные, областные, круговые и кольцевые диаграммы", "Блоки вычислений и формулы LaTeX", "Обложки, цвет текста, выделение, изображения и вложения", "Шаблоны, корзина и история версий", "Экспорт и импорт Markdown", "Автоматическое резервное копирование в папку и быстрая запись по глобальному сочетанию клавиш", "Светлая, тёмная или системная тема; быстрый поиск по ⌘K"],
    calc: "Расчёты пересчитываются сами", chart: "Диаграммы, написанные текстом", chartData: [["Янв", 42], ["Фев", 58], ["Мар", 35], ["Апр", 71], ["Май", 64]],
  },
  not: { title: "Чего он намеренно не делает", items: ["Не требует аккаунта.", "По умолчанию заметки хранятся на вашем Mac.", "Не показывает рекламу и не собирает статистику.", "Нет совместной работы в реальном времени. Это личный блокнот.", "ИИ необязателен. Если выбрать удалённый сервис, ему отправляются сообщение и недавняя история переписки; заметка отправляется только при её прикреплении."] },
  faq: { title: "Вопросы", items: [["Это бесплатно?", "Да. Код открыт, платных тарифов нет. ИИ можно использовать по желанию. Если вы подключите платного провайдера, он выставляет счёт напрямую по вашему ключу."], ["Где хранятся мои заметки?", "В базе SQLite на вашем Mac. В любой момент можно экспортировать всё в Markdown и настроить автоматическое резервное копирование в папку."], ["Нужен ли интернет?", "Чтобы писать заметки, интернет не нужен. Сеть используют только облачный ИИ и Claude через MCP. Локальные модели в Ollama или LM Studio работают офлайн."], ["Почему не Notion?", "Notion отлично подходит для команд. Memobot нужен тем, кто хочет быстрый личный блокнот без аккаунта и зависимости от сервера."], ["Есть версия для Windows, Linux или iPhone?", "Пока только для macOS."]] },
  roadmap: { title: "В разработке", lead: "Разработка открыта. Список следующих шагов находится в GitHub issues.", items: ["Теги и простые свойства, например статус и дата", "Таблицы, которые редактируются прямо в блоке", "Базы данных с представлениями: таблица, канбан и календарь", "Улучшенный поиск по японскому тексту", "Синхронизация между вашими устройствами"], link: "Открыть роадмап" },
  install: { title: "Установка в три шага", steps: [["Скоро", "здесь появится первая версия для macOS."], ["Перетащите", "Memobot в «Программы»."], ["Откройте", "и создайте первую страницу через ⌘N."]], note: "Если macOS блокирует приложение, сначала попробуйте открыть его один раз. Только если вы доверяете этой копии, откройте «Системные настройки › Конфиденциальность и безопасность › Открыть всё равно»." },
  story: { chapters: [["Блокнот, а не сервис.", "Открывается сразу, без аккаунта и интернета. Каждая страница начинается с заголовка, дальше просто пишите."], ["Все заметки остаются на вашем Mac.", "Страницы хранятся в базе SQLite на вашем компьютере. Экспортируйте всё в Markdown, когда захотите."], ["Claude подключается, когда вы зовёте.", "Через сервер MCP Claude ищет, читает и правит те же заметки, что вы видите на экране."]], db: "memobot.db · на вашем Mac", demoKicker: "Прокрутите, чтобы писать", demoTitle: "Страница, которая пишется, пока вы прокручиваете.", demoSteps: ["Введите заголовок", "Откройте меню /", "Вставьте таблицу", "Итог считается сам"], scroll: "Прокрутка" },
  footer: { line: "Memobot: проект с открытым кодом.", license: "Для тех, кто пишет на своём компьютере." },
};

const de: Dict = {
  htmlLang: "de", label: "Deutsch",
  nav: { why: "Warum", features: "Funktionen", install: "Installieren", source: "GitHub", skip: "Zum Inhalt springen", download: "Demnächst herunterladen", language: "Sprache" },
  hero: {
    kicker: "Notizen für macOS · offline · Open Source",
    title: "Notizen auf deinem Mac.",
    sub: "Memobot ist ein Notizbuch im Stil von Notion, das ohne Internet funktioniert, alles in einer lokalen Datenbank speichert und Claude deine Notizen nur dann lesen und schreiben lässt, wenn du es willst.",
    download: "Für macOS demnächst herunterladen", meta: "macOS 12 oder neuer · kostenlos", source: "Quellcode ansehen",
  },
  demo: { pages: ["Tagebuch", "Projekte", "Budget"], title: "Budget März", menu: "Blöcke", menuItems: ["Überschrift 1", "Aufgabe"], block: "Budgettabelle", head: ["Artikel", "Menge", "Preis", "Summe"], rows: [["Kaffee", 2, 8.5], ["Brot", 4, 1.2], ["Milch", 6, 4.99]], total: "Summe" },
  why: {
    title: "Warum es das gibt",
    lead: "Notiz-Apps sind zu Diensten geworden: Konto, Abo, der Server einer anderen Firma. Für ein persönliches Notizbuch ist das zu viel Ballast.",
    items: [
      ["Funktioniert offline", "Öffnet sofort, und alles funktioniert ohne Internet. Kein Server muss antworten, damit du schreiben kannst."],
      ["Deine Daten bleiben bei dir", "Seiten liegen in einer SQLite-Datenbank auf deinem Computer. Kein Konto, kein Login, kein Tracking."],
      ["KI nur, wenn du sie rufst", "Memo, das Maskottchen, spricht mit der KI deiner Wahl: OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral oder lokale Modelle mit Ollama und LM Studio. Der Schlüssel bleibt im macOS-Schlüsselbund."],
      ["Gebaut für Claude", "Ein MCP-Server lässt Claude deine Notizen durchsuchen, lesen, anlegen und bearbeiten. Die App bleibt offline; nur Claude braucht Internet."],
    ],
  },
  features: {
    title: "Was es heute kann",
    items: ["Block-Editor: ziehen, umsortieren und Blocktyp umwandeln", "/-Menü und Markdown-Kürzel (#, -, [ ] und Backticks)", "Seiten und Unterseiten als Baum, mit Favoriten", "Links zwischen Seiten und Backlinks", "Tabellen mit Formeln wie =sum(D1:D3)", "Balken-, Linien-, Flächen-, Torten- und Ringdiagramme", "Rechenblöcke und LaTeX-Formeln", "Cover, Textfarben, Markierungen, Bilder und Anhänge", "Vorlagen, Papierkorb und Versionsverlauf", "Markdown-Export und -Import", "Automatisches Backup in einen Ordner und Schnellnotiz per globalem Kurzbefehl", "Helles, dunkles oder System-Design; Schnellsuche mit ⌘K"],
    calc: "Rechnungen, die sich neu rechnen", chart: "Diagramme als Text geschrieben", chartData: [["Jan", 42], ["Feb", 58], ["Mär", 35], ["Apr", 71], ["Mai", 64]],
  },
  not: { title: "Was es bewusst nicht tut", items: ["Es verlangt kein Konto.", "Notizen bleiben standardmäßig auf deinem Mac.", "Keine Werbung, keine Nutzungsdaten.", "Keine Echtzeit-Zusammenarbeit: Es ist ein persönliches Notizbuch.", "KI ist optional. Wenn du einen externen Anbieter wählst, erhält er deine Nachricht und den jüngsten Gesprächsverlauf; eine Seite wird nur gesendet, wenn du sie anhängst."] },
  faq: { title: "Fragen", items: [["Ist es kostenlos?", "Ja. Der Code ist offen, und es gibt keinen Bezahltarif. KI ist optional: Wenn du einen kostenpflichtigen Anbieter nutzt, rechnet er direkt über deinen eigenen Schlüssel ab."], ["Wo liegen meine Notizen?", "In einer SQLite-Datenbank auf deinem Mac. Du kannst jederzeit alles als Markdown exportieren und automatische Backups in einen Ordner planen."], ["Brauche ich Internet?", "Zum Schreiben nicht. Nur Cloud-KI und Claude über MCP nutzen das Netz. Lokale Modelle mit Ollama oder LM Studio laufen offline."], ["Warum nicht einfach Notion?", "Notion ist großartig für Teams. Memobot ist für alle, die ein schnelles persönliches Notizbuch wollen – ohne Konto und ohne Server dazwischen."], ["Läuft es unter Windows, Linux oder auf dem iPhone?", "Vorerst nur unter macOS."]] },
  roadmap: { title: "In Arbeit", lead: "Die Entwicklung ist offen. Die nächsten Schritte stehen in den GitHub-Issues.", items: ["Tags und einfache Eigenschaften wie Status und Datum", "Tabellen, die man direkt im Block bearbeitet", "Datenbanken mit Ansichten: Tabelle, Kanban und Kalender", "Bessere Suche für japanische Texte", "Synchronisierung zwischen deinen Geräten"], link: "Roadmap ansehen" },
  install: { title: "In drei Schritten installieren", steps: [["Demnächst", "erscheint hier die erste macOS-Version."], ["Ziehe", "Memobot in den Programme-Ordner."], ["Öffne", "die App und lege mit ⌘N deine erste Seite an."]], note: "Wenn macOS die App blockiert, versuche zuerst, sie einmal zu öffnen. Nur wenn du dieser Kopie vertraust, öffne Systemeinstellungen › Datenschutz & Sicherheit › Dennoch öffnen." },
  story: { chapters: [["Ein Notizbuch, kein Dienst.", "Öffnet sofort, ohne Konto und ohne Internet. Jede Seite beginnt mit einem Titel, der Rest ist Schreiben."], ["Alle Notizen bleiben auf deinem Mac.", "Seiten liegen in einer SQLite-Datenbank auf deinem Computer. Exportiere alles als Markdown, wann du willst."], ["Claude kommt, wenn du rufst.", "Über den MCP-Server sucht, liest und bearbeitet Claude dieselben Notizen, die du auf dem Bildschirm siehst."]], db: "memobot.db · auf deinem Mac", demoKicker: "Scrollen zum Schreiben", demoTitle: "Eine Seite, die sich beim Scrollen selbst schreibt.", demoSteps: ["Titel tippen", "/-Menü öffnen", "Tabelle einfügen", "Summe rechnet sich"], scroll: "Scrollen" },
  footer: { line: "Memobot ist Open Source.", license: "Für alle, die auf dem eigenen Computer schreiben." },
};

const fr: Dict = {
  htmlLang: "fr", label: "Français",
  nav: { why: "Pourquoi", features: "Fonctions", install: "Installer", source: "GitHub", skip: "Aller au contenu", download: "Bientôt", language: "Langue" },
  hero: {
    kicker: "Notes pour macOS · hors ligne · open source",
    title: "Vos notes, sur votre Mac.",
    sub: "Memobot est un carnet façon Notion qui fonctionne sans internet, garde tout dans une base locale et laisse Claude lire et écrire vos notes seulement quand vous le voulez.",
    download: "Version macOS bientôt disponible", meta: "macOS 12 ou plus récent · gratuit", source: "Voir le code",
  },
  demo: { pages: ["Journal", "Projets", "Budget"], title: "Budget de mars", menu: "Blocs", menuItems: ["Titre 1", "Tâche"], block: "Tableau de budget", head: ["Article", "Qté", "Prix", "Total"], rows: [["Café", 2, 8.5], ["Pain", 4, 1.2], ["Lait", 6, 4.99]], total: "Total" },
  why: {
    title: "Pourquoi il existe",
    lead: "Les apps de notes sont devenues des services : compte, abonnement, serveur d'une autre entreprise. Pour un carnet personnel, c'est trop lourd.",
    items: [
      ["Fonctionne hors ligne", "S'ouvre instantanément et tout marche sans internet. Aucun serveur n'a besoin de répondre pour que vous écriviez."],
      ["Vos données restent chez vous", "Les pages vivent dans une base SQLite sur votre ordinateur. Pas de compte, pas de connexion, pas de pistage."],
      ["L'IA seulement quand vous l'appelez", "Memo, la mascotte, parle à l'IA de votre choix : OpenAI, Anthropic, Gemini, OpenRouter, Groq, Mistral, ou des modèles locaux avec Ollama et LM Studio. La clé reste dans le trousseau macOS."],
      ["Pensé pour Claude", "Un serveur MCP permet à Claude de chercher, lire, créer et modifier vos notes. L'app reste hors ligne ; seul Claude a besoin d'internet."],
    ],
  },
  features: {
    title: "Ce qu'il fait déjà",
    items: ["Éditeur de blocs : glisser, réordonner et changer le type d'un bloc", "Menu / et raccourcis Markdown (#, -, [ ] et accents graves)", "Pages et sous-pages en arbre, avec favoris", "Liens entre pages et rétroliens", "Tableaux avec formules, comme =sum(D1:D3)", "Graphiques en barres, lignes, aires, camembert et anneau", "Blocs de calcul et formules LaTeX", "Couvertures, couleurs de texte, surlignage, images et pièces jointes", "Modèles, corbeille et historique des versions", "Export et import Markdown", "Sauvegarde automatique dans un dossier et capture rapide par raccourci global", "Thème clair, sombre ou système ; recherche rapide avec ⌘K"],
    calc: "Des calculs qui se recalculent", chart: "Des graphiques écrits en texte", chartData: [["Jan", 42], ["Fév", 58], ["Mar", 35], ["Avr", 71], ["Mai", 64]],
  },
  not: { title: "Ce qu'il ne fait pas, exprès", items: ["Il ne demande pas de compte.", "Par défaut, vos notes restent sur votre Mac.", "Ni publicité, ni collecte d'usage.", "Pas de collaboration en temps réel : c'est un carnet personnel.", "L'IA est facultative. Si vous choisissez un fournisseur distant, il reçoit votre message et l'historique récent de la conversation ; une page n'est envoyée que si vous la joignez."] },
  faq: { title: "Questions", items: [["C'est gratuit ?", "Oui. Le code est ouvert et il n'y a pas d'offre payante. L'IA est facultative : si vous utilisez un fournisseur payant, il vous facture directement via votre propre clé."], ["Où sont stockées mes notes ?", "Dans une base SQLite sur votre Mac. Vous pouvez tout exporter en Markdown à tout moment et programmer des sauvegardes automatiques dans un dossier."], ["Faut-il internet ?", "Pas pour écrire. Seules l'IA dans le cloud et Claude via MCP utilisent le réseau. Les modèles locaux avec Ollama ou LM Studio fonctionnent hors ligne."], ["Pourquoi pas Notion ?", "Notion est excellent pour les équipes. Memobot s'adresse à qui veut un carnet personnel rapide, sans compte ni serveur au milieu."], ["Ça marche sous Windows, Linux ou sur iPhone ?", "Pour l'instant, uniquement sous macOS."]] },
  roadmap: { title: "En chantier", lead: "Le développement est ouvert. Les prochaines étapes sont dans les issues GitHub.", items: ["Tags et propriétés simples, comme statut et date", "Tableaux modifiables directement dans le bloc", "Bases de données avec vues : tableau, kanban et calendrier", "Meilleure recherche pour les textes en japonais", "Synchronisation entre vos appareils"], link: "Voir la roadmap" },
  install: { title: "Installer en trois étapes", steps: [["Bientôt", "la première version macOS sera publiée ici."], ["Glissez", "Memobot dans Applications."], ["Ouvrez", "l'app et créez votre première page avec ⌘N."]], note: "Si macOS bloque l’app, essayez d’abord de l’ouvrir une fois. Si cette copie est fiable, consultez Réglages Système › Confidentialité et sécurité › Ouvrir quand même." },
  story: { chapters: [["Un carnet, pas un service.", "S’ouvre tout de suite, sans compte ni internet. Chaque page commence par un titre ; le reste, c’est écrire."], ["Toutes les notes restent sur votre Mac.", "Les pages vivent dans une base SQLite sur votre ordinateur. Exportez tout en Markdown quand vous voulez."], ["Claude arrive quand vous l’appelez.", "Via le serveur MCP, Claude cherche, lit et modifie les mêmes notes que vous voyez à l’écran."]], db: "memobot.db · sur votre Mac", demoKicker: "Faites défiler pour écrire", demoTitle: "Une page qui s’écrit pendant que vous faites défiler.", demoSteps: ["Tapez un titre", "Ouvrez le menu /", "Insérez un tableau", "Le total se calcule"], scroll: "Défiler" },
  footer: { line: "Memobot est open source.", license: "Pour celles et ceux qui écrivent sur leur propre ordinateur." },
};

export const dicts: Record<Lang, Dict> = { pt, en, es, ja, zh, ko, ru, de, fr };
export const langs = Object.keys(dicts) as Lang[];

/** Idioma inicial: ?lang= na URL, depois a escolha salva, depois o idioma do navegador. */
export function initialLang(): Lang {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (fromUrl && fromUrl in dicts) return fromUrl as Lang;
  const saved = localStorage.getItem("memobot.site.lang");
  if (saved && saved in dicts) return saved as Lang;
  for (const l of navigator.languages ?? [navigator.language]) {
    const base = l.toLowerCase().split("-")[0];
    if (base in dicts) return base as Lang;
  }
  return "en";
}

export const money = (lang: Lang, n: number) => new Intl.NumberFormat(dicts[lang].htmlLang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
