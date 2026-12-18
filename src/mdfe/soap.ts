/** Conteúdo do header SOAP (`Chamada.cabecalho`) de todo serviço do MDF-e: `cUF` e `versaoDados` (`GerarUFSoap`). */
export const cabecalhoSoap = (cUF: string | number, versao = '3.00'): string => `<cUF>${cUF}</cUF><versaoDados>${versao}</versaoDados>`;
