# Have a reader without context read it (文脈のない読み手に読ませる)

Read this after newly writing or substantially rewriting a document others will read.

1. Start a subagent. Do not pass the conversation history or the request; pass only the document path and the following request text

   ```text
   次の文書を、初めて読む読み手として読んでください。書き手の意図は知らないものとします。
   次の4つを、該当箇所の引用と一緒に箇条書で挙げてください。直し方は書かなくてかまいません。
   - 説明のないまま使われている用語や略語
   - 何を指すかが決まらない語（「これ」「上記」「その設定」など）
   - 前の文から次の文へのつながりが分からない箇所や、手順の抜け
   - 文書を書くまでのやり取りを知らないと、意味が分からない箇所（「ご指摘のとおり」など）
   該当がなければ「なし」とだけ答えてください。
   文書：<文書の絶対パス>
   ```

2. Read the listed places and fix whatever the document lacks. Do not change places that are only the reader's misreading and need no fix
3. After fixing, check the document again with `score.mjs`
