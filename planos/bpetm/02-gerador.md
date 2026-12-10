# Parte 02: gerador

**Objetivo:** `gerarBPeTM(bpe)` devolve o XML sem assinatura, válido no XSD.

**Pré-requisito:** parte 01 pronta.

## Ler antes

- `src/comum/xml.ts` (`tag`, `grupo`), `src/comum/util.ts` (`gerarChave`)
- `src/cte/gerar.ts`: ICMS (mesmos CST 00, 20, 45, 90, SN) e IBS/CBS
- `schemas/bpe/bpeTiposBasico_v1.00.xsd:1146-1800` (`TBPeTM`) e os tipos usados (`TImp`, `TTribBPe`, `TIBSCBSTot`)
- ACBr: `Base\ACBrBPeXmlWriter.pas:228-470` e `1151-1432`; `ACBrDFe.RTC.XmlWriter.pas:251-330`
- Demo: `Exemplos\ACBrDFe\ACBrBPe\Delphi\Frm_ACBrBPe.pas:785-963`

## Ordem das tags (XSD)

```
<BPeTM xmlns="http://www.portalfiscal.inf.br/bpe">
  <infBPe versao="1.00" Id="BPe<chave>">
    ide: cUF tpAmb mod serie nBP cBP cDV modal dhEmi dCompet tpEmis verProc tpBPe CFOP
    emit: CNPJ IE IEST? xNome xFant? (IM CNAE)? CRT enderEmit TAR? ISUFEmit?
    detBPeTM idEqpCont (1..99): UFIniViagem UFFimViagem? placa? prefixo?
      det nViagem (1..990): cMunIni cMunFim? (nContInicio nContFim)? qPass vBP vBPLiq?
        imp: ICMS infAdFisco? IBSCBS?
        Comp (1..n): xNome qComp
    total: qPass vBP vBPLiq? ICMSTot(vBC vICMS) IBSCBSTot? vTotDFe?
    autXML (0..10)  infAdic?  infRespTec?
  </infBPe>
</BPeTM>
```

Confira a ordem dos atributos de `infBPe` no writer do ACBr (na NF-e, `Id` vem antes de `versao`).

## Entregas

1. **`src/bpe/model.ts`:** tipos do TM, só os campos da árvore acima. `tpBPe` fixo `'4'`, `mod` fixo `'63'`, `tpEmis` só `'1'`.
2. **`src/bpe/gerar.ts`:** `gerarBPeTM(bpe)` e `chaveDoXML(xml)` (`Id="BPe(\d{44})"`). Chave, `Id` e `cDV` sempre recalculados; sem `cBP`, sorteia.
3. **IBS/CBS:** `gIBSCBS` só com CST `200` (regra do ACBr). `IBSCBSTot` e `vTotDFe` só no `total`.
4. **`src/bpe/xsd.ts`:** `validarBPeTM(xml)` contra `bpe/bpeTM_v1.00.xsd`.
5. **Divergências ACBr × XSD** da visão geral: decida pelo XSD e registre cada uma em `PROGRESSO.md` §Desvios. Confira se o writer gera `ide/modal` no TM.
6. Exportar em `src/bpe/index.ts`.

## Testes

`test/bpe/gerar.test.ts`, com o objeto de `test/bpe/apoio.ts` montado a partir do demo do ACBr (CNPJ, série e município trocados pelos de teste):
- O XML gerado é igual a `test/bpe/BPeTM-referencia.xml`. Esse arquivo é escrito à mão na primeira vez, conferido tag a tag com o writer do ACBr e com o XSD, e depois só muda com justificativa (vale a regra 10 do `CLAUDE.md`).
- O XML com uma `Signature` falsa passa em `validarBPeTM`.
- Dois `detBPeTM`, dois `det` e `Comp` repetido saem na ordem.
- CST `000` no IBS/CBS: o `gIBSCBS` some, sem erro.
- `chaveDoXML` devolve 44 dígitos com modelo `63` nas posições 21-22.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Desvios registrados.
