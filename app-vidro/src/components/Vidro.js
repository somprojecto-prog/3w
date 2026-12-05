// Base do efeito de vidro. É a ÚNICA peça que fala com o expo-glass-effect e o expo-blur.
//   iPhone com iOS 26+  -> vidro de verdade (Liquid Glass)           modo "nativo"
//   Android / iOS antigo -> vidro fosco (desfoque + borda de brilho)  modo "desfoque"
//   "Reduzir transparência" ligado -> fundo translúcido simples        modo "simples"
import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useColorScheme } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect';

// No Android o desfoque precisa de saber o que está "por baixo": o App põe aqui a referência.
export const AlvoDesfoque = createContext(null);

const TEM_VIDRO_NATIVO = (() => {
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable(); } catch (e) { return false; }
})();

export function useModoVidro() {
  const [reduzir, setReduzir] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled?.().then(setReduzir).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', setReduzir);
    return () => sub?.remove?.();
  }, []);
  if (reduzir) return 'simples';
  return TEM_VIDRO_NATIVO ? 'nativo' : 'desfoque';
}

export const NOME_MODO = {
  nativo: 'vidro nativo do iPhone (iOS 26)',
  desfoque: 'vidro fosco (desfoque)',
  simples: 'translúcido simples (Reduzir transparência ligado)'
};

export default function Vidro({ style, tint, interativo = false, estilo = 'regular', children }) {
  const escuro = useColorScheme() === 'dark';
  const modo = useModoVidro();
  const alvo = useContext(AlvoDesfoque);

  // Atenção: nunca ponhas opacity 0 neste componente nem nos pais — o vidro deixa de aparecer.
  if (modo === 'nativo') {
    return (
      <GlassView style={style} glassEffectStyle={estilo} isInteractive={interativo} tintColor={tint}>
        {children}
      </GlassView>
    );
  }

  const borda = escuro ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.75)';
  const sombra = escuro ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.28)';

  if (modo === 'desfoque') {
    return (
      <View style={[style, { overflow: 'hidden', borderWidth: 1, borderColor: borda }]}>
        <BlurView
          blurTarget={alvo}
          blurMethod="dimezisBlurView"
          intensity={70}
          tint={escuro ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint || sombra }]} />
        {children}
      </View>
    );
  }

  return (
    <View
      style={[
        style,
        {
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth,
          backgroundColor: escuro ? 'rgba(44,44,48,0.88)' : 'rgba(255,255,255,0.88)',
          borderColor: borda
        }
      ]}
    >
      {children}
    </View>
  );
}
