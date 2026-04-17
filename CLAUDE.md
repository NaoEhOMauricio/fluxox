# FluxoX — Contexto para Claude Code

## O que é este projeto
FluxoX é um app desktop (Electron + React + TypeScript + Tailwind + better-sqlite3) para controle de fluxo de caixa de MEI brasileiro. Dados operacionais ficam 100% locais (SQLite). Auth e planos de assinatura usam Supabase compartilhado com o app mobile FichaX.

**Path:** `C:\Users\leona\fluxox -`
**Supabase projeto:** nsczyrmdzyottnwoktyr (mesmo do FichaX)

---

## O que já foi feito (integração FichaX ↔ FluxoX)

### Supabase — tabela user_profiles
Controla quais módulos o usuário tem acesso. Criada com:
```sql
CREATE TABLE user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id),
  plan text NOT NULL DEFAULT 'free',  -- 'free' | 'pro'
  mesa boolean NOT NULL DEFAULT false,
  delivery boolean NOT NULL DEFAULT false,
  expires_at timestamptz,
  trial_ends_at timestamptz,
  updated_at timestamptz DEFAULT now()
);
```
Trigger `handle_new_user` cria linha automática no signup com plan='free' e trial_ends_at=now()+14d.

### Fluxo de ativação de plano
1. Usuário paga R$29,90 no **FichaX** (app mobile React Native)
2. Mercado Pago chama webhook → Edge Function `mp-webhook` no Supabase
3. `user_profiles` atualizado: plan='pro', mesa=true, delivery=true, expires_at=+31d
4. FluxoX lê o perfil no login → módulos aparecem automaticamente

### Arquivos modificados no FluxoX

**`src/context/AuthContext.tsx`**
- Adicionada interface `UserProfile` com campos: id, plan, mesa, delivery, expires_at, trial_ends_at
- Adicionada função `fetchProfile(userId)` que busca `user_profiles` no Supabase
- Contexto expõe: `userProfile`, `profileLoading`, `trialDaysLeft`, `appLocked`, `refreshProfile`
- `trialDaysLeft`: -1 se plano pago, 0 se expirado, N dias restantes
- `appLocked`: true quando plan='free' E trialDaysLeft === 0

**`src/components/Sidebar.tsx`**
- Lê `userProfile?.mesa` e `userProfile?.delivery` do AuthContext
- Mesa e Delivery só aparecem no menu se respectivamente true
- `isPremiumEnabled()` e `isDeliveryEnabled()` marcados como @deprecated (não usar mais)

**`src/pages/SettingsPage.tsx`**
- Mesa e Delivery exibidos como read-only ("Gerenciado pelo admin")
- Removidos toggles de localStorage

---

## Próxima tarefa: Auto-update via GitHub Releases

### Objetivo
- Usuário baixa o instalador `.exe` de uma página (GitHub ou site próprio)
- Quando há nova versão no GitHub Releases, o app notifica e atualiza sozinho em background

### Pacote a usar
`electron-updater` (parte do `electron-builder`, custo zero com GitHub público ou privado)

### O que precisa ser feito

#### 1. Instalar electron-updater
```bash
npm install electron-updater
```

#### 2. Configurar electron-builder no package.json
Adicionar seção `publish` dentro de `"build"`:
```json
"publish": {
  "provider": "github",
  "owner": "SEU_USUARIO_GITHUB",
  "repo": "fluxox"
}
```
Também adicionar `"releaseInfo"` e garantir que `"win"` tenha `"artifactName"` definido.

#### 3. Adicionar auto-update no electron/main.ts
Importar e configurar `autoUpdater` do `electron-updater`:
- Verificar atualizações ao iniciar (após `createWindow()`)
- Enviar eventos IPC para o renderer: `update-available`, `update-downloaded`
- Baixar automaticamente quando disponível
- Instalar ao reiniciar o app

#### 4. Adicionar IPC no preload.ts
Expor os eventos de update para o renderer via `contextBridge`.

#### 5. Adicionar banner de update na UI (React)
Componente pequeno que aparece quando `update-downloaded` for recebido, com botão "Reiniciar e atualizar".

#### 6. Configurar GitHub Repository
- Criar repositório `fluxox` no GitHub (pode ser privado)
- Gerar Personal Access Token com permissão `repo`
- Salvar como variável de ambiente `GH_TOKEN` para o build

### Como publicar uma nova versão
```bash
# 1. Incrementa a versão em package.json (ex: "1.0.0" → "1.1.0")
# 2. Build + publica no GitHub Releases:
GH_TOKEN=seu_token npm run build -- --publish always
```
Isso gera o instalador e cria o Release automaticamente.

---

## Estrutura de arquivos relevantes
```
electron/
  main.ts          ← adicionar autoUpdater aqui
  preload.ts       ← expor eventos de update via contextBridge
src/
  context/
    AuthContext.tsx ← userProfile do Supabase (já feito)
  components/
    Sidebar.tsx     ← lê mesa/delivery do userProfile (já feito)
    UpdateBanner.tsx ← CRIAR: notificação de update disponível
  pages/
    SettingsPage.tsx ← read-only para features premium (já feito)
package.json        ← adicionar electron-updater + publish config
```

---

## Credenciais e ambiente
- Supabase URL: https://nsczyrmdzyottnwoktyr.supabase.co
- Supabase Anon Key: em `src/services/supabaseClient.ts` (hardcoded — está ok para Electron)
- GitHub: usuário é `leonardo.clemente.braga@gmail.com` — criar repo `fluxox`

## Avisos importantes
- NÃO usar localStorage para controlar features premium — usa Supabase user_profiles
- Dados operacionais (vendas, caixa, estoque) ficam SEMPRE locais no SQLite
- O app deve funcionar offline para dados operacionais — só auth/planos precisam de internet
