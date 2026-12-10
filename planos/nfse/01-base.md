# Parte 01: base

**Objetivo:** XSD, endereços e transporte REST prontos, sem gerar documento ainda.

## Ler antes

- `src/CLAUDE.md` §Novo documento
- `src/comum/soap.ts`, `src/comum/xsd.ts`
- `planos/bpetm/01-base.md` (mesma parte, para o BP-e)
- `<acbr>\Fontes\ACBrDFe\ACBrNFSeX\ACBrNFSeXServicos.ini:402-419`
- `PadraoNacional.Provider.pas:151-221` (config) e `:1540-1571` (envio)
- `Base\WebServices\ACBrNFSeXWebserviceBase.pas`: `TACBrNFSeXWebserviceRest` (`:238`). Ver cabeçalhos HTTP que o ACBr manda (`Content-Type`, `Accept`)

## Entregas

1. **XSD:** copiar `…\Schemas\NFSe\PadraoNacional\1.01\Producao\` para `schemas/nfse/` e `…\1.01\Homologacao\` para `schemas/nfse/homologacao/`, sem editar. Se `xmldsig-core-schema.xsd` faltar em alguma, conferir de onde o `DPS_v1.01.xsd` o importa. Atualizar `schemas/CLAUDE.md`.
2. **`src/comum/rest.ts`:** `requisitar({ url, metodo, cert, corpo?, timeoutMs? })` → `{ status, json }`.
   - Reaproveita de `soap.ts` a criação do `Agent` (PEM, TLS 1.2+, `CAS`) e `comVagaDoCertificado`. Extraia o que for comum para não duplicar; `chamar` continua igual por fora.
   - `Content-Type: application/json`, `Accept: application/json`.
   - Status 2xx e 4xx com JSON: devolve (o 400 da Sefin traz `erros`; quem decide é o serviço).
   - 5xx, corpo que não é JSON, tempo, conexão: `ErroDFe` com o `tipo` certo, mesma dica de `UNABLE_TO_GET_ISSUER_CERT_LOCALLY`.
3. **`src/nfse/servicos.ts`:** `url(servico, tpAmb)` para `sefin` e `adn`, a partir da constante:
   - Produção: `https://sefin.nfse.gov.br/sefinnacional`, `https://adn.nfse.gov.br`.
   - Homologação (produção restrita): `https://sefin.producaorestrita.nfse.gov.br/SefinNacional`, `https://adn.producaorestrita.nfse.gov.br`.
   - Consulta pública (para o QR Code do DANFSe): `ProLinkURL`/`HomLinkURL` do `.ini`.
   - Conferir a raiz TLS dos dois hosts (`openssl s_client` ou `node -e`). Se não estiver em `CAS`, siga o guia de diagnóstico do `CLAUDE.md`.
4. **Subcaminho:** `src/nfse/index.ts` (só `url` por ora), `./nfse` em `package.json` `exports`.
5. Criar `planos/nfse/PROGRESSO.md` com as seções do BP-e TM (partes, desvios, documentos emitidos, pendências). Primeiro desvio: endereços sem `.ini`. Em §Pendências, copie a tabela de `00-visao-geral.md` §Futuras implementações.

## Testes

`test/nfse/servicos.test.ts` e `test/rest.test.ts`:
- URLs de produção e homologação dos dois hosts.
- `requisitar` contra um servidor HTTPS local (ver `test/servidor.test.ts`): 200 com JSON, 400 com `erros` devolvido sem lançar, 500 lança `ErroDFe sefaz`, corpo HTML lança `ErroDFe sefaz`, tempo esgotado lança `ErroDFe tempo`.
- `validarXSD` acha os dois `DPS_v1.01.xsd` (só carregar; o gerador vem na 02).

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Testes de CT-e, NF-e e BP-e intocados.
