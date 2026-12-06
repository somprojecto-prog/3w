import { NativeModules, Platform } from 'react-native';

let CallKeep = null;
try {
  // O módulo só existe depois de um development build/prebuild nativo.
  // No Expo Go, a app continua a abrir sem falhar.
  CallKeep = require('react-native-callkeep').default;
} catch {
  CallKeep = null;
}

const CONFIG = {
  ios: {
    appName: '3W',
    supportsVideo: true,
    maximumCallGroups: '1',
    maximumCallsPerCallGroup: '1'
  },
  android: {
    alertTitle: 'Permissão para chamadas',
    alertDescription: 'A 3W precisa de gerir chamadas para mostrar chamadas recebidas.',
    cancelButton: 'Cancelar',
    okButton: 'Permitir',
    imageName: 'ic_launcher',
    additionalPermissions: []
  }
};

export async function prepararChamadasNativas() {
  if (!CallKeep) {
    return { ativo: false, motivo: 'development-build-necessario' };
  }

  try {
    await CallKeep.setup(CONFIG);
    CallKeep.setAvailable(true);
    return { ativo: true };
  } catch (erro) {
    console.warn('[3W] Não foi possível iniciar CallKeep:', erro);
    return { ativo: false, motivo: erro?.message || 'erro-desconhecido' };
  }
}

export function mostrarChamadaRecebida({ id, nome, video = false }) {
  if (!CallKeep) return false;
  CallKeep.displayIncomingCall(
    String(id),
    '3W',
    nome || 'Contacto 3W',
    'generic',
    Boolean(video)
  );
  return true;
}

export function iniciarChamadaNativa({ id, nome, video = false }) {
  if (!CallKeep) return false;
  CallKeep.startCall(String(id), nome || 'Contacto 3W', '3W', null, Boolean(video));
  return true;
}

export function terminarChamadaNativa(id) {
  if (!CallKeep) return false;
  CallKeep.endCall(String(id));
  return true;
}

export function registarEventosDeChamada({ aoAtender, aoRecusar, aoTerminar } = {}) {
  if (!CallKeep) return () => {};

  const listeners = [
    ['answerCall', ({ callUUID }) => aoAtender?.(callUUID)],
    ['endCall', ({ callUUID }) => aoTerminar?.(callUUID)],
    ['didPerformSetMutedCallAction', () => {}]
  ];

  listeners.forEach(([evento, callback]) => CallKeep.addEventListener(evento, callback));
  return () => listeners.forEach(([evento, callback]) => CallKeep.removeEventListener(evento, callback));
}

export const suportaChamadasNativas = Boolean(CallKeep) && (Platform.OS === 'ios' || Platform.OS === 'android');
