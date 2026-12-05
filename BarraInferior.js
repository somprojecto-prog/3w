// Barra de baixo em vidro, flutuante e em cápsula, como no iPhone.
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Vidro from './Vidro';

export default function BarraInferior({ separadores, ativo, aoMudar }) {
  const insets = useSafeAreaInsets();
  const escuro = useColorScheme() === 'dark';
  return (
    <View pointerEvents="box-none" style={[styles.area, { bottom: Math.max(insets.bottom, 12) }]}>
      <Vidro style={styles.barra}>
        <View style={styles.linha}>
          {separadores.map((s) => {
            const selecionado = s.id === ativo;
            const cor = selecionado ? '#0A84FF' : escuro ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.6)';
            return (
              <Pressable
                key={s.id}
                onPress={() => aoMudar(s.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: selecionado }}
                accessibilityLabel={s.titulo}
                style={[
                  styles.item,
                  selecionado && { backgroundColor: escuro ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.07)' }
                ]}
              >
                <Ionicons name={selecionado ? s.icone : `${s.icone}-outline`} size={24} color={cor} />
                <Text style={[styles.rotulo, { color: cor }]}>{s.titulo}</Text>
              </Pressable>
            );
          })}
        </View>
      </Vidro>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: 'absolute', left: 20, right: 20, zIndex: 10 },
  barra: { borderRadius: 36, padding: 6 },
  linha: { flexDirection: 'row' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 30, gap: 2 },
  rotulo: { fontSize: 11, fontWeight: '600' }
});
