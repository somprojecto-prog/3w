// Página rolável com espaço para as barras de vidro (o conteúdo passa por baixo delas).
// O conteúdo em si NÃO usa vidro — só barras e botões.
import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BotaoVidro from './BotaoVidro';
import { NOME_MODO, useModoVidro } from './Vidro';

const CORES = ['#FF6B6B', '#FFB347', '#4ECDC4', '#5B8DEF', '#A66CFF', '#FF8FB1', '#7BD88F'];

export default function Pagina({ titulo, texto }) {
  const insets = useSafeAreaInsets();
  const escuro = useColorScheme() === 'dark';
  const modo = useModoVidro();
  return (
    <ScrollView
      style={{ backgroundColor: escuro ? '#000' : '#F2F2F7' }}
      contentContainerStyle={{ paddingTop: insets.top + 90, paddingBottom: Math.max(insets.bottom, 12) + 110, paddingHorizontal: 16, gap: 14 }}
    >
      <Text style={[styles.h1, { color: escuro ? '#fff' : '#111' }]}>{titulo}</Text>
      <Text style={{ color: escuro ? '#aaa' : '#555', fontSize: 16 }}>{texto}</Text>
      <Text style={{ color: escuro ? '#8e8e93' : '#6b6b70', fontSize: 13 }}>Modo do vidro: {NOME_MODO[modo]}</Text>
      <View style={styles.botoes}>
        <BotaoVidro titulo="Começar" icone="play" tint="rgba(10,132,255,0.35)" onPress={() => {}} />
        <BotaoVidro titulo="Partilhar" icone="share-outline" onPress={() => {}} />
      </View>
      {CORES.map((cor, i) => (
        <View key={cor} style={[styles.cartao, { backgroundColor: cor }]}>
          <Text style={styles.cartaoTitulo}>Cartão {i + 1}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 32, fontWeight: '800' },
  botoes: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  cartao: { height: 150, borderRadius: 22, padding: 18, justifyContent: 'flex-end' },
  cartaoTitulo: { color: '#fff', fontSize: 20, fontWeight: '700' }
});
