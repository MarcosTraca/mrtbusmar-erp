/**
 * Fonte única e AUTOMÁTICA da versão do sistema MRT Busmar ERP.
 * A versão é lida do package.json em tempo de build (resolvida pelo Vite) —
 * nunca precisa ser atualizada à mão: ao commitar uma versão nova no
 * package.json, o rodapé passa a exibi-la sozinho.
 */
import packageJson from '../package.json'

export const APP_VERSION: string = packageJson.version
