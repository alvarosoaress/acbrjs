# Parte 07: DANFSe

**Objetivo:** `gerarDANFSe(xmlNFSe)` devolve o PDF do DANFSe no layout do Padrão Nacional.

## Ler antes

- `src/bpe/dabpe*.ts` (o mais recente), `src/comum/pdf.ts`, `pdfDados.ts`, `threads.ts`
- `<acbr>\Fontes\ACBrDFe\ACBrNFSeX\DANFSE\FPDF\ACBr.DANFSeX.FPDFPadraoNacional.pas` (1730 linhas): o layout a portar
- `DANFSE\Fortes\ACBrNFSeXDANFSeRLPadraoNacional.pas`: só para tirar dúvida de campo
- Logo: `DANFSE\logo-nfs-e-horizontal.png`
- `PadraoNacional.LerXml.pas`: onde cada campo do DANFSe está no XML da NFS-e

## Entregas

1. **Entrada:** o XML da NFS-e como a Sefin devolve (`<NFSe>` com `infNFSe` e a DPS dentro). Ler com `@xmldom/xmldom`, como o DABPe.
2. **Layout:** portar o FPDF campo a campo: cabeçalho com logo e QR Code (URL da consulta pública com a chave, `ProLinkURL`), emitente, tomador, serviço, tributação municipal e federal, valores, IBS/CBS, informações complementares. Mensagem de homologação quando `ambGer`/`tpAmb` for 2.
3. **Worker thread:** `gerarDANFSe` roda em `threads.ts`; `desenharDANFSe` na thread atual, para depurar. Mesmo padrão de `gerarDABPeTM`.
4. Logo copiado para `data/` (vai no pacote).

## Testes

`test/nfse/danfse.test.ts`:
- PDF da NFS-e de exemplo do ACBr (1.00) e de uma 1.01 montada a partir da referência da parte 02: começa com `%PDF`, uma página.
- Campo ausente não quebra o PDF.
- Grave em `saida/` para conferência no olho e peça ao usuário para aprovar o visual. É o critério de pronto desta parte, como foi o do DABPe.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. DANFSe aprovado no olho pelo usuário.
