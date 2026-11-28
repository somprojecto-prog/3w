# 3W — Segurança (passos curtos)

## O que já vem neste zip
- Cabeçalho **Content-Security-Policy** (bloqueia scripts, frames e formulários de outros sites) — `vercel.json`
- Funções `/api/notificar-*`: recusam pedidos de outros sites e travam abusos (30 pedidos/min por pessoa) — `api/_seguranca.js`
- Cron `limpar-status`: comparação segura do segredo
- Mensagens de erro sem detalhes internos
- Páginas de teste (`teste-notificacoes`, `versao`) fora do Google

## O que tens de fazer tu (2 min cada)
1. **Vercel → Environment Variables:** confirma que `CRON_SECRET` existe. Nunca ponhas a `SUPABASE_SERVICE_ROLE_KEY` em ficheiros do site.
2. **Supabase → Authentication → Providers → Email:** liga "Confirm email" e o tamanho mínimo da palavra-passe (8+).
3. **Supabase → Authentication → Attack Protection:** liga a proteção de palavras-passe vazadas e o CAPTCHA no registo.
4. **Supabase → Authentication → URL Configuration:** deixa só os teus domínios nas Redirect URLs.
5. Liga a **verificação em 2 passos** no GitHub, Vercel e Supabase.
6. Corre `supabase/seguranca.sql` no SQL Editor (só lê) e envia-me os resultados.

## Se o site ficar com algo partido depois do deploy
Abre a consola do navegador (F12). Se aparecer "Refused to ... Content Security Policy", diz-me o endereço que aparece e eu abro essa exceção. Para voltar atrás já, apaga a linha `Content-Security-Policy` no `vercel.json`.
