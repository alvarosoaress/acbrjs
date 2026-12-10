export type Servico = 'sefin' | 'adn' | 'consultaPublica';

// Seção [PadraoNacional] do ACBrNFSeXServicos.ini:402-419; o resto do .ini é de outros provedores.
// A distribuição (ConsultarDFe) usa `adn` + '/contribuintes'. A consulta pública termina em
// `chave=`: o ACBr troca %CodVerif% pela chave.
const URLS: Record<'1' | '2', Record<Servico, string>> = {
  '1': {
    sefin: 'https://sefin.nfse.gov.br/sefinnacional',
    adn: 'https://adn.nfse.gov.br',
    consultaPublica: 'https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=',
  },
  '2': {
    sefin: 'https://sefin.producaorestrita.nfse.gov.br/SefinNacional',
    adn: 'https://adn.producaorestrita.nfse.gov.br',
    consultaPublica: 'https://www.producaorestrita.nfse.gov.br/ConsultaPublica/?tpc=1&chave=',
  },
};

/** URL base do serviço. `tpAmb` 2 é a produção restrita. */
export function url(servico: Servico, tpAmb: '1' | '2'): string {
  return URLS[tpAmb][servico];
}
