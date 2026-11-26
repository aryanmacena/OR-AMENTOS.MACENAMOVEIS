# App de Orçamentos — Macena Móveis Planejados

Site no **GitHub Pages** (grátis) + banco, login, fotos e IA no **Supabase** (grátis).
Sem Replit e sem Netlify.

## O que tem na pasta

| Arquivo | Para que serve |
|---|---|
| `index.html`, `css/`, `js/` | O app (vai para o GitHub) |
| `js/config.js` | Onde você cola a URL e a chave do Supabase |
| `supabase/schema.sql` | Cria as tabelas, a segurança e a pasta de fotos |
| `supabase/functions/analisar-movel/index.ts` | A IA que lê foto + explicação e monta as peças |

Se você abrir o app antes de configurar o Supabase, ele funciona em **modo demonstração** (salva só no navegador, sem IA).

---

## Passo 1 — Supabase (projeto novo)

1. Em supabase.com, clique em **New project**. Nome: `orcamentos-macena`. Região: **South America (São Paulo)**. Anote a senha do banco.
   - O plano grátis permite **2 projetos ativos** por conta. Se a secretária e o almoxarifado já estiverem no Supabase, você vai precisar pausar um deles ou usar outra organização.
2. **SQL Editor → New query**: cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**. Deve aparecer "Success".
3. **Authentication → Users → Add user → Create new user**: crie o seu usuário e o do seu pai (e-mail + senha), marcando **Auto Confirm User**.
4. **Authentication → Sign In / Providers**: **desligue "Allow new users to sign up"**. Assim ninguém de fora consegue criar conta e ver seus orçamentos.
5. **Project Settings → API** (ou **Data API / API Keys**): copie a **Project URL** e a chave **anon / publishable**.

## Passo 2 — A IA (Edge Function)

1. No Supabase: **Edge Functions → Secrets → Add new secret**
   - Nome: `ANTHROPIC_API_KEY`
   - Valor: sua chave da API do Claude (pode ser a mesma da secretária; o crédito é dividido entre os dois apps)
2. **Edge Functions → Deploy a new function → Via Editor**
   - Nome da função: `analisar-movel` (exatamente assim)
   - Apague o código de exemplo, cole todo o conteúdo de `supabase/functions/analisar-movel/index.ts` e clique em **Deploy**.

Cada análise com foto custa poucos centavos de dólar.

## Passo 3 — Colocar a URL e a chave no app

Abra `js/config.js` e troque:

```js
export const SUPABASE_URL = "https://SEU-PROJETO.supabase.co";
export const SUPABASE_ANON_KEY = "sua-chave-anon-ou-publishable";
```

## Passo 4 — GitHub Pages

1. No GitHub: **New repository** → nome `orcamentos-macena` → **Public** → Create.
2. **Add file → Upload files**: arraste `index.html` e as pastas `css`, `js` e `supabase` → **Commit changes**.
3. **Settings → Pages**: em *Source*, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)** → Save.
4. Em 1 ou 2 minutos o app fica no ar em `https://SEU-USUARIO.github.io/orcamentos-macena/`.
5. No celular, abra o link e use **Adicionar à tela de início** para ficar como app.

## Passo 5 — Primeiro uso

1. Entre com seu e-mail e senha.
2. Abra a **Tabela de Materiais** e:
   - confira os preços das chapas;
   - cadastre seus padrões de MDF (Concrete, Freijó, Âmago...);
   - preencha os preços do metalon, da pintura, do pistão, do vidro e do espelho;
   - cadastre os modelos de puxador varão;
   - clique em **Salvar tabela**.
3. Em **Configurações**, envie o logo da Macena (PNG) e salve.

---

## Como o preço é calculado

1. **Chapas:** soma a área de **todas** as peças do projeto por padrão de MDF, acrescenta a % de perda e só então arredonda para chapas inteiras.
2. **Metalon:** soma os metros por perfil, acrescenta a perda e arredonda em barras.
3. **Ferragens:** dobradiças (3 por porta acima de 1,80 m; basculante leva 2 dobradiças + 1 pistão), corrediças, puxadores ou varão, kit de correr, fita de borda, vidro e espelho.
4. **Mão de obra:** pode ficar dentro da margem (como era no app antigo), ser um valor por chapa ou um % sobre o material.
5. **Custos do orçamento:** frete, instalação, parafusos, cola, consumíveis e serviços.
6. **Preço final** = custo total × (1 + margem). Com a margem de 150%, o resultado é o mesmo do multiplicador 2,5 que você usava.

Quando o orçamento passa para **Enviado** ou **Aprovado**, os preços dos materiais ficam **congelados** nele. Assim, se você mudar a tabela depois, o valor que o cliente recebeu não muda.
