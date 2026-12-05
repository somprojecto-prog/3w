// Barra de cima em vidro (título + botões). Flutua por cima do conteúdo.
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Vidro from './Vidro';
import BotaoVidro from './BotaoVidro';

export default function BarraSuperior({ titulo, aoPesquisar, aoNotificacoes }) {
  const insets = useSafeAreaInsets();
  const escuro = useColorScheme() === 'dark';
  return (
    <View pointerEvents="box-none" style={[styles.area, { top: insets.top + 6 }]}>
      <Vidro style={styles.barra}>
        <View style={styles.linha}>
          <Text style={[styles.titulo, { color: escuro ? '#fff' : '#111' }]}>{titulo}</Text>
          <View style={styles.acoes}>
            <BotaoVidro icone="search" onPress={aoPesquisar} />
            <BotaoVidro icone="notifications-outline" onPress={aoNotificacoes} />
          </View>
        </View>
      </Vidro>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: 'absolute', left: 16, right: 16, zIndex: 10 },
  barra: { borderRadius: 30, paddingVertical: 8, paddingLeft: 20, paddingRight: 8 },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontSize: 22, fontWeight: '700' },
  acoes: { flexDirection: 'row', gap: 4 }
});
