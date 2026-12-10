# Parte 01: base

**Objetivo:** XSD, `.ini` e transporte prontos para o BP-e, sem gerar documento ainda.

## Ler antes

- `src/CLAUDE.md` §Novo documento
- `src/comum/servicos.ts`, `src/comum/soap.ts`, `src/comum/xsd.ts`
- `planos/nfe/01-base.md` (mesma parte, para a NF-e)
- `<acbr>\Fontes\ACBrDFe\ACBrBPe\ACBrBPeWebServices.pas:360-420` (envelope, `versaoDados`)
- `<acbr>\Fontes\ACBrDFe\ACBrDFe.pas` (montagem do header SOAP: procure `CabecMsg`)

## Entregas

1. **XSD:** copiar a pasta inteira `<acbr>\Exemplos\ACBrDFe\Schemas\BPe\` (30 arquivos) para `schemas/bpe/`, sem editar. Atualizar `schemas/CLAUDE.md`.
2. **`.ini`:** copiar `<acbr>\Fontes\ACBrDFe\ACBrBPe\ACBrBPeServicos.ini` para `data/` sem alteração. Atualizar `data/CLAUDE.md`.
3. **`src/comum/servicos.ts`:** `Modelo` ganha `'BPe' | 'BPeTM'`, os dois apontando para `ACBrBPeServicos.ini`. `urlServico` recebe `versao = '1.00'` quando chamado pelo BP-e.
4. **`src/comum/soap.ts`:**
   - `Doc` ganha `'bpe'`.
   - `extrairResultado` aceita `bpeResultTMMsg` (hoje o regex só pega `…ResultMsg`).
   - SOAPAction: confira se `chamar` envia `action` no `Content-Type`. Se envia, a ação do BP-e TM em MG é `http://www.portalfiscal.inf.br/bpe/wsdl/BPeRecepcaoTM/bpeRecepcaoTM`.
   - Header: se o ACBr manda `<bpeCabecMsg>` com `cUF` e `versaoDados`, acrescente um campo opcional em `Chamada` com o mínimo necessário. Sem nome de documento no comum (regra 14).
5. **Subcaminho:** `src/bpe/index.ts` (vazio por ora), `./bpe` em `package.json` `exports`.
6. Criar `planos/bpetm/PROGRESSO.md` com as seções da NF-e (partes, desvios, documentos emitidos, pendências).

## Testes

`test/bpe/servicos.test.ts`:
- `urlServico('BPeTM', 'MG', '2', 'BPeRecepcaoTM', '1.00')` = `https://hbpe.fazenda.mg.gov.br/bpe/services/BPeRecepcaoTM`.
- `urlServico('BPeTM', 'MG', '2', 'BPeStatusServico', '1.00')` cai na seção `BPe_MG_H` pelo `Usar=`.
- `lerChave('BPe', 'MG', '2', 'URL-QRCode')` = `https://portalbpe.fazenda.mg.gov.br/portalbpe/sistema/qrcode.xhtml`.
- Uma UF sem `BPeRecepcaoTM` (ex.: uma que cai em `SVAN`) lança `ErroDFe validacao`.
- `extrairResultado` lê `<bpeResultTMMsg>`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Testes de CT-e e NF-e intocados.
