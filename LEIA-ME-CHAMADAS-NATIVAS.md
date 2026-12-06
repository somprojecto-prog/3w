# 3W — chamadas nativas

A app foi preparada para notificações de chamadas nativas através de `react-native-callkeep` e `expo-notifications`. O toque personalizado está em `assets/chamada-toque.mp3` e o ícone em `assets/icon-notification.png`.

## Instalação

Dentro desta pasta, executar:

```bash
npm install
npx expo prebuild
```

Depois é necessário usar um development build, e não o Expo Go:

```bash
npx expo run:android
# ou, num Mac com Xcode:
npx expo run:ios
```

O Expo Go não inclui o módulo CallKeep. A aplicação abre no Expo Go, mas o ecrã nativo de chamada só fica ativo num build Android/iOS compilado.

## O que já está preparado

`src/servicos/chamadasNativas.js` inicializa CallKeep, apresenta chamadas recebidas e encaminha os eventos de atender/terminar.

`src/servicos/notificacoesNativas.js` pede permissões, cria o canal Android de chamadas 3W com prioridade máxima e obtém o token nativo do dispositivo.

`app.json` inclui microfone, câmara, notificações, foreground service e os modos de background necessários para chamadas.

## Ainda necessário para produção

O backend precisa de guardar o token nativo Android/iOS associado ao utilizador e enviar FCM/APNs quando começa uma chamada. O Web Push do site não substitui FCM/APNs.

Para iPhone, PushKit/CallKit e as credenciais APNs VoIP têm de ser configuradas numa conta Apple Developer. Para Android, é necessário configurar Firebase/FCM e gerar a aplicação com um keystore próprio. Estes passos não podem ser concluídos apenas com o código local ou através do Expo Go.
