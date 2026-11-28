// Base do efeito de vidro. É a ÚNICA peça que fala com o expo-glass-effect.
// iOS 26+  -> vidro de verdade (igual ao do iPhone)
// resto    -> fundo translúcido com borda fina (Android, iOS antigos, "Reduzir transparência")
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useColorScheme } from 'react-native';
import { GlassView, isLiquidGlassAvailable, isGlassEffectAPIAvailable } from 'expo-glass-effect';

const TEM_VIDRO = (() => {
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable(); } catch (e) { return false; }
})();

export function useVidro() {
  const [reduzir, setReduzir] = useState(false);
  useEffect(() => {
    if (!TEM_VIDRO) return undefined;
    AccessibilityInfo.isReduceTransparencyEnabled?.().then(setReduzir).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', setReduzir);
    return () => sub?.remove?.();
  }, []);
  return TEM_VIDRO && !reduzir;
}

export default function Vidro({ style, tint, interativo = false, estilo = 'regular', children }) {
  const escuro = useColorScheme() === 'dark';
  const vidro = useVidro();

  // Atenção: nunca ponhas opacity 0 neste componente nem nos pais — o vidro deixa de aparecer.
  if (vidro) {
    return (
      <GlassView style={style} glassEffectStyle={estilo} isInteractive={interativo} tintColor={tint}>
        {children}
      </GlassView>
    );
  }
  return (
    <View
      style={[
        style,
        {
          overflow: 'hidden',
          borderWidth: StyleSheet.hairlineWidth,
          backgroundColor: escuro ? 'rgba(44,44,48,0.82)' : 'rgba(255,255,255,0.82)',
          borderColor: escuro ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)'
        }
      ]}
    >
      {children}
    </View>
  );
}
