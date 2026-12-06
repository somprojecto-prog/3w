import { useRef, useState } from 'react';
import { View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import BarraSuperior from './src/components/BarraSuperior';
import BarraInferior from './src/components/BarraInferior';
import Pagina from './src/components/Pagina';
import { AlvoDesfoque } from './src/components/Vidro';

const SEPARADORES = [
  { id: 'inicio', titulo: 'Início', icone: 'home' },
  { id: 'explorar', titulo: 'Explorar', icone: 'compass' },
  { id: 'mensagens', titulo: 'Mensagens', icone: 'chatbubble' },
  { id: 'perfil', titulo: 'Perfil', icone: 'person' }
];

const TEXTOS = {
  inicio: 'Ecrã inicial. Só as barras e os botões têm vidro.',
  explorar: 'Descobre coisas novas. O conteúdo passa por baixo das barras.',
  mensagens: 'As tuas conversas.',
  perfil: 'O teu perfil.'
};

export default function App() {
  const [ativo, setAtivo] = useState('inicio');
  const alvo = useRef(null);
  const atual = SEPARADORES.find((s) => s.id === ativo);
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <AlvoDesfoque.Provider value={alvo}>
        <View style={{ flex: 1 }}>
          <BlurTargetView ref={alvo} style={{ flex: 1 }}>
            <Pagina key={ativo} titulo={atual.titulo} texto={TEXTOS[ativo]} />
          </BlurTargetView>
          <BarraSuperior titulo="Meu App" aoPesquisar={() => {}} aoNotificacoes={() => {}} />
          <BarraInferior separadores={SEPARADORES} ativo={ativo} aoMudar={setAtivo} />
        </View>
      </AlvoDesfoque.Provider>
    </SafeAreaProvider>
  );
}
