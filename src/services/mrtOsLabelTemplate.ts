import type { LabelConfig, LabelElement } from './labelTemplates'

export const MRT_OS_LABEL_TEMPLATE_NAME = 'Etiqueta Ordem de Serviço (MRT)'

// Dimensões exatas da etiqueta padrão da OS da MRT Busmar: 100 x 50 mm (compacta para impressoras térmicas tipo Elgin L42 Pro Full)
export const MRT_OS_LABEL_CONFIG: LabelConfig = {
  width_mm: 100,
  height_mm: 50,
  marginTop_mm: 0,
  marginBottom_mm: 0,
  marginLeft_mm: 0,
  marginRight_mm: 0,
  rotation: 0,
  copies: 1,
}

// Logo SVG embutido de alta fidelidade MRT Busmar
export const MRT_LOGO_SVG_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100" width="240" height="100">
  <rect width="240" height="100" rx="4" fill="#0b0b0b"/>
  <polygon points="20,18 42,18 56,48 42,48" fill="#F59E0B"/>
  <text x="18" y="68" font-family="'Arial Black', 'Montserrat', Impact, sans-serif" font-weight="900" font-size="52" fill="#FFFFFF" letter-spacing="-1">MRT</text>
  <rect x="18" y="76" width="204" height="2" fill="#F59E0B"/>
  <text x="20" y="93" font-family="'Arial Black', Arial, sans-serif" font-weight="900" font-size="16" fill="#FFFFFF" letter-spacing="9">BUSMAR</text>
</svg>`)

/**
 * Cria a lista simplificada de elementos da Etiqueta de Ordem de Serviço (MRT) 100x50 mm.
 * Contém apenas:
 * - Cabeçalho: logo + razão social
 * - QR Code
 * - Caixa destacada: "Ord. Serviço nº: {os_numero}"
 * - Cliente: {cliente}
 * - Responsável pelo Pedido: {responsavel_pedido}
 * - Vendedor: {vendedor}
 * - 3 campos editáveis opcionais: Campo 1, Campo 2, Campo 3 (personalizáveis pelo usuário)
 */
export function buildMrtOsLabelElements(customLogoUrl?: string): LabelElement[] {
  const logoData = customLogoUrl || MRT_LOGO_SVG_DATA_URL

  return [
    // 1. LOGO MRT BUSMAR (canto superior esquerdo)
    {
      id: 'os_el_logo',
      type: 'image',
      x_mm: 2,
      y_mm: 2,
      width_mm: 22,
      height_mm: 8,
      content: 'Logo MRT Busmar',
      imageData: logoData,
    },

    // 2. TÍTULO RAZÃO SOCIAL MRT BUSMAR (ao lado do logo)
    {
      id: 'os_el_razao',
      type: 'text',
      x_mm: 25,
      y_mm: 2,
      width_mm: 73,
      height_mm: 7,
      content: 'MRT BUSMAR IND. COM. E SERVIÇOS LTDA.',
      fontSize: 7.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 3. CAIXA DESTACADA COM NÚMERO DA ORDEM DE SERVIÇO (Destaque visual)
    {
      id: 'os_el_numero_box',
      type: 'text',
      x_mm: 2,
      y_mm: 11,
      width_mm: 76,
      height_mm: 7.5,
      content: 'Ord. Serviço nº: {os_numero}',
      fontSize: 10.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1.5,
      borderColor: '#000000',
    },

    // 4. QR CODE (canto superior/médio direito)
    {
      id: 'os_el_qrcode',
      type: 'qrcode',
      x_mm: 80,
      y_mm: 11,
      width_mm: 18,
      height_mm: 18,
      content: 'https://mrtbusmar.com.br',
    },

    // 5. CLIENTE
    {
      id: 'os_el_cliente',
      type: 'text',
      x_mm: 2,
      y_mm: 19.5,
      width_mm: 76,
      height_mm: 4.5,
      content: 'Cliente: {cliente}',
      fontSize: 7,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 6. RESPONSÁVEL PELO PEDIDO
    {
      id: 'os_el_resp_pedido',
      type: 'text',
      x_mm: 2,
      y_mm: 24.5,
      width_mm: 48,
      height_mm: 4.5,
      content: 'Resp. Pedido: {responsavel_pedido}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 7. VENDEDOR
    {
      id: 'os_el_vendedor',
      type: 'text',
      x_mm: 51,
      y_mm: 24.5,
      width_mm: 47,
      height_mm: 4.5,
      content: 'Vendedor: {vendedor}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 8. CAMPO 1 (EDITÁVEL OPCIONAL)
    {
      id: 'os_el_campo_1',
      type: 'text',
      x_mm: 2,
      y_mm: 30.5,
      width_mm: 96,
      height_mm: 5.5,
      content: 'Campo 1: {campo_1}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },

    // 9. CAMPO 2 (EDITÁVEL OPCIONAL)
    {
      id: 'os_el_campo_2',
      type: 'text',
      x_mm: 2,
      y_mm: 37,
      width_mm: 96,
      height_mm: 5.5,
      content: 'Campo 2: {campo_2}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },

    // 10. CAMPO 3 (EDITÁVEL OPCIONAL)
    {
      id: 'os_el_campo_3',
      type: 'text',
      x_mm: 2,
      y_mm: 43.5,
      width_mm: 96,
      height_mm: 5.5,
      content: 'Campo 3: {campo_3}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1,
      borderColor: '#CCCCCC',
    },
  ]
}
