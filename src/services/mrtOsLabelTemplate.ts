import type { LabelConfig, LabelElement } from './labelTemplates'

export const MRT_OS_LABEL_TEMPLATE_NAME = 'Etiqueta Ordem de Serviço (MRT)'

// Dimensões exatas da etiqueta padrão da OS da MRT Busmar: 100 x 50 mm (compacta para impressoras térmicas tipo Elgin L42 Pro Full)
export const MRT_OS_LABEL_CONFIG: LabelConfig = {
  width_mm: 100,
  height_mm: 50,
  marginTop_mm: 1,
  marginBottom_mm: 1,
  marginLeft_mm: 1.5,
  marginRight_mm: 1.5,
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
 * Cria a lista completa de elementos da Etiqueta de Ordem de Serviço (MRT)
 * Layout ajustado para 100x50 mm legível e hierarquizado em duas colunas.
 */
export function buildMrtOsLabelElements(customLogoUrl?: string): LabelElement[] {
  const logoData = customLogoUrl || MRT_LOGO_SVG_DATA_URL

  return [
    // 1. LOGO MRT BUSMAR (canto superior esquerdo)
    {
      id: 'os_el_logo',
      type: 'image',
      x_mm: 1.5,
      y_mm: 1.5,
      width_mm: 22,
      height_mm: 9,
      content: 'Logo MRT Busmar',
      imageData: logoData,
    },

    // 2. TÍTULO RAZÃO SOCIAL MRT BUSMAR (ao lado do logo)
    {
      id: 'os_el_razao',
      type: 'text',
      x_mm: 25,
      y_mm: 1.2,
      width_mm: 73.5,
      height_mm: 4.5,
      content: 'MRT BUSMAR IND; COM. E SERVIÇOS Ltda.',
      fontSize: 7,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 3. ENDEREÇO DA EMPRESA (abaixo da razão social)
    {
      id: 'os_el_endereco_empresa',
      type: 'text',
      x_mm: 25,
      y_mm: 5.5,
      width_mm: 73.5,
      height_mm: 3.5,
      content: 'Rua Maba nº 381 - Parada de Lucas - 21241-071 - Rio de Janeiro / RJ',
      fontSize: 5.2,
      fontFamily: 'Arial',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 4. CAIXA DESTACADA COM NÚMERO DA ORDEM DE SERVIÇO (Destaque visual)
    {
      id: 'os_el_numero_box',
      type: 'text',
      x_mm: 25,
      y_mm: 9.2,
      width_mm: 73.5,
      height_mm: 7.2,
      content: 'Ord. Serviço nº: {os_numero}',
      fontSize: 10,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
      borderWidth_px: 1.5,
      borderColor: '#000000',
    },

    // 5. LINHA 1 DE DADOS: DATA & PED. COMPRA & SOLICITANTE & OC (Y ~ 17mm)
    {
      id: 'os_el_data',
      type: 'text',
      x_mm: 1.5,
      y_mm: 17,
      width_mm: 23,
      height_mm: 3.8,
      content: 'Data: {data}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_ped_compra',
      type: 'text',
      x_mm: 25.5,
      y_mm: 17,
      width_mm: 25,
      height_mm: 3.8,
      content: 'Ped. Compra: {oc}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_solicitante',
      type: 'text',
      x_mm: 51.5,
      y_mm: 17,
      width_mm: 27,
      height_mm: 3.8,
      content: 'Solicitante: {solicitante}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_oc_topo',
      type: 'text',
      x_mm: 79.5,
      y_mm: 17,
      width_mm: 19,
      height_mm: 3.8,
      content: 'OC.: {oc}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 6. LINHA 2: CLIENTE & VENDEDOR & PROPOSTA (Y ~ 21mm)
    {
      id: 'os_el_cliente',
      type: 'text',
      x_mm: 1.5,
      y_mm: 21,
      width_mm: 58,
      height_mm: 4.2,
      content: 'Cliente: {cliente}',
      fontSize: 6.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_vendedor',
      type: 'text',
      x_mm: 60,
      y_mm: 21,
      width_mm: 38.5,
      height_mm: 4.2,
      content: 'Vendedor: {vendedor}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 7. LINHA 3: PROPOSTA & ELEV & CÓDIGO (Y ~ 25.5mm)
    {
      id: 'os_el_proposta',
      type: 'text',
      x_mm: 1.5,
      y_mm: 25.5,
      width_mm: 34,
      height_mm: 3.8,
      content: 'Proposta: {proposta}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_elev',
      type: 'text',
      x_mm: 36.5,
      y_mm: 25.5,
      width_mm: 24,
      height_mm: 3.8,
      content: 'Elev: {elev}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_codigo',
      type: 'text',
      x_mm: 61.5,
      y_mm: 25.5,
      width_mm: 37,
      height_mm: 3.8,
      content: 'Código: {codigo}',
      fontSize: 5.8,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 8. LINHA 4: DESCRIÇÃO DA PEÇA & QUANTIDADE (Y ~ 29.5mm)
    {
      id: 'os_el_descr_peca',
      type: 'text',
      x_mm: 1.5,
      y_mm: 29.5,
      width_mm: 68,
      height_mm: 5.5,
      content: 'Descr. da Peça: {descricao_peca}',
      fontSize: 6.2,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },
    {
      id: 'os_el_qt_pecas',
      type: 'text',
      x_mm: 70.5,
      y_mm: 29.5,
      width_mm: 28,
      height_mm: 5.5,
      content: 'Qt. de Peças: {qt_pecas}',
      fontSize: 6.5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 9. LINHA 5: ENDEREÇO DA OBRA (Y ~ 35.2mm)
    {
      id: 'os_el_end_obra',
      type: 'text',
      x_mm: 1.5,
      y_mm: 35.2,
      width_mm: 97,
      height_mm: 4.2,
      content: 'End. Obra: {endereco_obra}',
      fontSize: 5.6,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 10. QR CODE WHATSAPP (CANTO INFERIOR ESQUERDO)
    {
      id: 'os_el_qr_whats',
      type: 'qrcode',
      x_mm: 1.5,
      y_mm: 39.8,
      width_mm: 9,
      height_mm: 9,
      content: 'https://wa.me/5521979930116',
    },
    {
      id: 'os_el_txt_whats',
      type: 'text',
      x_mm: 11.2,
      y_mm: 40,
      width_mm: 33,
      height_mm: 8.5,
      content: 'Fale conosco:\nWhatsApp (21) 97993-0116',
      fontSize: 5,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'left',
    },

    // 11. RODAPÉ E-MAIL (CENTRAL)
    {
      id: 'os_el_email_rodape',
      type: 'text',
      x_mm: 43.5,
      y_mm: 44.2,
      width_mm: 35,
      height_mm: 4.5,
      content: 'vendas@mrtbusmar.com.br',
      fontSize: 5.2,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'center',
    },

    // 12. QR CODE SITE (CANTO INFERIOR DIREITO)
    {
      id: 'os_el_txt_site',
      type: 'text',
      x_mm: 56,
      y_mm: 40,
      width_mm: 31,
      height_mm: 4.2,
      content: 'www.mrtbusmar.com.br',
      fontSize: 5.2,
      fontFamily: 'Arial',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textAlign: 'right',
    },
    {
      id: 'os_el_qr_site',
      type: 'qrcode',
      x_mm: 88,
      y_mm: 39.8,
      width_mm: 9,
      height_mm: 9,
      content: 'https://www.mrtbusmar.com.br',
    },
  ]
}
