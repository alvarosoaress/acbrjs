# Parte 08: autorizar a NF-e

**Objetivo:** enviar a NF-e à SEFAZ e devolver o `nfeProc`.

**Pré-requisito:** parte 07 pronta em `PROGRESSO.md`, com status real 107.

## Ler antes

- `src/cte/autorizar.ts` (91 linhas): encadeamento em `:45-70`, `lerRetorno` em `:72-91`
- `src/cte/avisos.ts:53-83`: `verificar`
- `test/autorizar.test.ts`: retorno simulado e teste real em `:62`
- `CLAUDE.md` da raiz: regras 7, 8 e 13

## Referência no ACBr

`<acbr>\Fontes\ACBrDFe\ACBrNFe\ACBrNFeWebServices.pas`:

| Linhas | O quê |
|---|---|
| 986-1429 | `TNFeRecepcao` (autorização) |
| 1191-1221 | montagem do `enviNFe`, limite de 500 KB |
| 1239-1347 | leitura do retorno síncrono |
| 1433-1841 | `TNFeRetRecepcao` (consulta do recibo) |
| 1524-1549 | repetição enquanto vier 105 |

- Autorização: serviço `…/nfe/wsdl/NFeAutorizacao4`, ação `nfeAutorizacaoLote`, chave do `.ini` `NfeAutorizacao_4.00`.
- Recibo: serviço `…/nfe/wsdl/NFeRetAutorizacao4`, ação `nfeRetAutorizacaoLote`, chave `NFeRetAutorizacao_4.00`.
- `nfeProc`: `Comum\ACBrDFeComum.Proc.pas:294-301`.
- cStat de sucesso: `ACBrNFe.pas:292-308`.

Corpo do envio:

```xml
<enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>1</idLote><indSinc>1</indSinc><NFe …>…</NFe></enviNFe>
```

## Entregas

1. **`src/nfe/autorizar.ts`**: `autorizar(nfe, cfg)`, na ordem:
   1. `assinar(gerarNFe(nfe), 'infNFe', cert)`
   2. se `cfg.validarXSD`, `validarNFe`; erro vira `ErroDFe('validacao')`
   3. montar o `enviNFe` com a nota assinada, **sem reformatar** (regra 2)
   4. checar o limite de 500 KB
   5. `cfg.antesDeEnviar?.(xmlAssinado)`
   6. `chamar({ doc: 'nfe', … })`, sem gzip
   7. `lerRetorno`
2. **`lerRetorno(xmlRetorno, xmlAssinado, avisos)`**:
   - lote `104` + `protNFe` com `100` ou `150` → autorizado
   - lote `103` com `nRec` → consultar o recibo
   - qualquer outro cStat → `autorizado: false`, sem exceção (regra 7)
   - recorte o `protNFe` por regex antes de ler o `cStat`, como no CT-e
3. **Consulta de recibo:** `consReciNFe` (`tpAmb`, `nRec`); repetir enquanto vier `105`, com espera de pelo menos 1 s e número máximo de tentativas.
4. **`nfeProc`**, por concatenação de texto:
   ```xml
   <nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00">{NFe assinada}{protNFe como veio}</nfeProc>
   ```
5. **`src/nfe/avisos.ts`**: `verificar(nfe)` com os validadores de `src/cte/avisos.ts` (CNPJ, CPF, município). Só o que vale para qualquer emitente.
6. Resultado no mesmo formato do CT-e: `{ autorizado, cStat, xMotivo, nProt, chave, xmlProc, avisos }`.

## Fora desta parte

Lote com mais de 1 nota, zip (`nfeDadosMsgZip`), contingência, denegação como estado próprio.

## Testes (`test/nfe/autorizar.test.ts`)

- Retorno simulado `104` + `protNFe 100` → `autorizado: true`, e o `xmlProc` passa em `nfe/procNFe_v4.00.xsd`.
- Retorno simulado com rejeição → `autorizado: false`, sem exceção.
- Retorno `103` dispara a consulta de recibo (transporte simulado).
- O `enviNFe` gerado passa em `nfe/enviNFe_v4.00.xsd`.
- O `DigestValue` da nota dentro do `nfeProc` é o mesmo da nota assinada.
- **Real**, ligado por `NFE_EMITIR=1`: emite em homologação, série 888, `emit/CNPJ 11222333000181`, e grava o `nfeProc` em `saida/`. Copie as travas do teste do CT-e (`serie888()`).

**O teste real cria uma NF-e de verdade na base de homologação. Rode uma vez, com o usuário ciente. Nunca em loop.**

Rejeições prováveis na primeira emissão: emitente não credenciado, IE inválida, IBS/CBS obrigatório. Anote o cStat e o que resolveu.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Uma NF-e autorizada em homologação, com chave e protocolo anotados.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`: chave, `nProt`, UF, data, rejeições vistas. Guarde a chave: as partes 09 e 12 usam.
