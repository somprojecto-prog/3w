// Botão de vidro em cápsula (ou redondo, se só tiver ícone).
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Vidro from './Vidro';

export default function BotaoVidro({ titulo, icone, onPress, tint, style }) {
  const escuro = useColorScheme() === 'dark';
  const cor = escuro ? '#fff' : '#111';
  const redondo = !titulo;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={titulo || icone}
      style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.96 : 1 }] }, style]}
    >
      <Vidro interativo tint={tint} style={[styles.base, redondo ? styles.redondo : styles.capsula]}>
        <View style={styles.conteudo}>
          {icone ? <Ionicons name={icone} size={20} color={cor} /> : null}
          {titulo ? <Text style={[styles.texto, { color: cor }]}>{titulo}</Text> : null}
        </View>
      </Vidro>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { height: 44, justifyContent: 'center' },
  capsula: { borderRadius: 22, paddingHorizontal: 20 },
  redondo: { width: 44, borderRadius: 22 },
  conteudo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  texto: { fontSize: 16, fontWeight: '600' }
});
