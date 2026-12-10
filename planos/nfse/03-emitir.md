# Parte 03: assinatura e emissão

**Objetivo:** `emitir(dps, { cert })` assina, valida, envia e devolve a NFS-e ou os erros.

## Ler antes

- `src/bpe/autorizar.ts` (fluxo mais recente) e `src/comum/rest.ts` (parte 01)
- `PadraoNacional.Provider.pas`: `PrepararEmitir :337` (assinatura em `:383`), `TratarRetornoEmitir :398-502`, `ProcessarMensagemDeErros :259-336`, `PrepararArquivoEnvio :1540-1571`
- `PadraoNacional.LerXml.pas`: leitura de `infNFSe` (só os campos do resultado)

## Fluxo

```
DPS ──gerarDPS──▶ XML ──assinar('infDPS')──▶ ──validarXSD (opcional)──▶
   gzip + base64 ──▶ POST <sefin>/nfse  {"dpsXmlGZipB64": …}
   ◀── 201 { chaveAcesso, idDps, nfseXmlGZipB64, alertas } ──▶ { autorizado: true, chave, nNFSe, xmlNFSe, alertas }
   ◀── 400 { erros: [{ Codigo, Descricao, Complemento }] }   ──▶ { autorizado: false, erros }
```

## Entregas

1. **`assinar(xml, 'infDPS', cert)`** sem mudar `src/comum/assinar.ts`. Conferir que a `Signature` fica como último filho de `<DPS>`, depois de `</infDPS>`.
2. **`validarDPS(xml, tpAmb)`**: XSD da pasta do ambiente (`nfse/` ou `nfse/homologacao/`).
3. **`emitir`** em `src/nfse/emitir.ts`:
   - XML em UTF-8, sem declaração e sem quebra de linha (o ACBr tira as quebras antes do gzip).
   - Resultado: `autorizado`, `chave` (50 dígitos), `idDPS`, `nNFSe`, `dhProc`, `xmlNFSe` (descompactado, como veio: é o documento a guardar), `alertas`, `erros`.
   - Chaves do JSON lidas sem diferenciar maiúsculas (`idDps`/`idDPS`, `Codigo`/`codigo`).
   - Rejeição é resultado; o resto lança `ErroDFe` (regra 7).
4. Exportar em `src/nfse/index.ts`.

## Testes

`test/nfse/emitir.test.ts`, contra a Sefin simulada (adaptar `simularSefaz` para JSON):
- Assinatura confere com `xml-crypto` (`checkSignature`) e o `DigestValue` é estável para o mesmo XML.
- Corpo enviado: JSON com `dpsXmlGZipB64`; descompactado, é a DPS assinada byte a byte.
- 201 com `nfseXmlGZipB64` (use a NFS-e de exemplo do ACBr compactada): resultado com chave, número e XML.
- 400 com `erros`: `autorizado: false`, erros lidos com as duas grafias.
- Corpo não JSON e 500: `ErroDFe sefaz`.
- `validarXSD: true` com DPS inválida: `ErroDFe validacao` antes de enviar.

## Critério de pronto

`npm test` e `npm run typecheck` verdes.
