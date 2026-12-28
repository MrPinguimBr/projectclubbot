/** O texto das boas-vindas. Os pedaços entre chaves são trocados na hora de enviar. */
export const TEXTO_PADRAO = 'Boas-vindas ao **{servidor}**, {pessoa}! 🐧\nVocê é o membro nº {numero}. Monte o seu perfil com /editar e abra o seu primeiro baú com /bau-diario.';
export const MAX_TEXTO = 800;

export const montarTexto = (texto, trocas) => (texto || TEXTO_PADRAO).replace(/\{(pessoa|servidor|numero|regras)\}/g, (_, k) => trocas[k] ?? '');
