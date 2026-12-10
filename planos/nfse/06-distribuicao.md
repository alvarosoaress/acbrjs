# Parte 06: distribuição por NSU

**Objetivo:** `distribuicaoDFe` traz da ADN as NFS-e e eventos em que o CNPJ do certificado aparece, a partir de um NSU.

## Ler antes

- `src/nfe/distribuicao.ts` (mesma ideia na NF-e: `ultNSU`, lote, documentos lidos)
- `PadraoNacional.Provider.pas`: `PrepararConsultarDFe :1046-1057`, `TratarRetornoConsultarDFe :1060-1226`. Atenção ao `DecodeBase64` duplo em `:964` (consulta de evento): entenda quando a ADN manda o arquivo duas vezes codificado

## Entregas

`distribuicaoDFe({ nsu, cnpjConsulta? }, { cert, tpAmb })` em `src/nfse/distribuicao.ts`:
- `GET <adn>/contribuintes/DFe/{nsu}[?cnpjConsulta=…]`.
- Devolve `{ status, ultNSU, documentos: [{ nsu, tipo, chave, xml }] }`, com o XML descompactado.
- Lote vazio ou "nenhum documento" é resultado, não exceção.
- Sem laço interno: quem chama guarda o `ultNSU` e decide quando voltar.

## Testes

`test/nfse/distribuicao.test.ts`, ADN simulada: lote com NFS-e e evento, lote vazio, `cnpjConsulta` na URL, erro da ADN.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.
