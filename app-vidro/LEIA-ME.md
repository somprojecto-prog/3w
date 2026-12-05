# App com vidro estilo iPhone (Liquid Glass)

O vidro está **só nas barras e nos botões**. Tudo passa por um único ficheiro: `src/components/Vidro.js`.

## Passos
1. `npm install`
2. `npx expo install --fix`   (ajusta todas as versões ao teu Expo)
3. `npx expo start` e abre no iPhone com o Expo Go
   (se o Expo Go não abrir por causa da versão: `npx expo run:ios`)

## Onde está o vidro
- `BarraSuperior.js` — barra de cima
- `BarraInferior.js` — barra de baixo (cápsula flutuante)
- `BotaoVidro.js` — botões (cápsula ou redondo)

## Para usar nos teus ecrãs
```js
import BotaoVidro from './src/components/BotaoVidro';
<BotaoVidro titulo="Comprar" icone="cart-outline" onPress={...} />
```

## Como o vidro aparece
O ecrã mostra a linha **"Modo do vidro"**:
- **vidro nativo** — iPhone com iOS 26 ou superior (Liquid Glass verdadeiro)
- **vidro fosco** — Android e iPhones antigos (desfoque + borda de brilho)
- **translúcido simples** — quando "Reduzir transparência" está ligado

Depois de mudares o `package.json`, corre outra vez os passos 1 e 2.
- Nunca ponhas `opacity: 0` numa barra de vidro nem nos pais dela: o vidro deixa de aparecer.
