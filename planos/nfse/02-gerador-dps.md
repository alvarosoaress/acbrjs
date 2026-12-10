# Parte 02: gerador da DPS

**Objetivo:** `gerarDPS(dps)` produz a DPS 1.01 sem assinatura, válida no XSD.

## Ler antes

- `src/comum/xml.ts`, `src/bpe/modelo.ts`, `src/bpe/gerar.ts` (o gerador mais recente)
- `schemas/nfse/DPS_v1.01.xsd` e `tiposComplexos_v1.01.xsd` (`TCInfDPS` ~linha 740 em diante): a ordem das tags vem daqui
- `PadraoNacional.GravarXml.pas`: `GerarXMLDPS :479`, `GerarXMLInfDps :670`, prestador `:1057-1170`, tomador `:1172-1265`, serviço `:1360-1420`, `GerarXMLInformacoesComplementares :1659`, valores `:1709-1830`, tributação `:2175-2398`, `GerarXMLSubstituicao :1038`, IBS/CBS `:749-850`, `GerarChaveDPS :232`, regras da NT 009 `:2416-2446`
- `Base\ACBrNFSeXConversao.pas`: códigos de cada enum (regime, tpRetISSQN, tribISSQN, cMotivo…)
- `<acbr>\Testes\Recursos\NFSe\Provedores\PadraoNacional\PadraoNacional_01-nfse.xml`: tem uma DPS dentro (versão 1.00)

## Entregas

1. **`src/nfse/modelo.ts`:** interface `DPS` só com os grupos do escopo (`00-visao-geral.md` §Escopo). Números são `number`; códigos (cMun, CEP, cTribNac, cNBS, IM) são `string`. Enums como união de literais.
2. **`src/nfse/gerar.ts`:**
   - `<DPS xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01"><infDPS Id="…">`.
   - Id recalculado sempre (`idDPS(dps)`, exportado): 45 caracteres. Nunca lido do objeto.
   - `dhEmi` com fuso (`TSDateTimeUTC`): conferir o formato exato no XSD.
   - Ordem e omissões do XSD, conferidas com o writer. Toda tag por `tag()`/`grupo()`.
   - `toma`: CNPJ, CPF, NIF ou `cNaoNIF`; endereço nacional (`endNac`) ou exterior (`endExt`).
   - `subst` só sai com `chSubstda`.
3. **IBS/CBS:** ler o grupo `IBSCBS` do XSD da DPS. Não é o mesmo do CT-e: não reaproveite à força. Registre em §Desvios qualquer regra do ACBr que descarte o grupo sem erro.
4. **Acentos:** a NFS-e de exemplo tem `RAZÃO SOCIAL`. Ver se o writer do ACBr tira acentos no Padrão Nacional (`RetirarAcentos`) e seguir o ACBr.
5. **XML de referência:** não há DPS 1.01 no ACBr. Monte `test/nfse/DPS-referencia.xml` à mão a partir da DPS de `PadraoNacional_01-nfse.xml`, levada para 1.01 e para o escopo, conferida tag a tag com o writer. Esse é o contrato do gerador (regra 10).

## Onde o ACBr e o XSD podem divergir

Anote aqui e em `PROGRESSO.md` §Desvios ao achar. O XSD vence, porque a Sefin rejeita por schema.

## Testes

`test/nfse/gerar.test.ts`:
- Igualdade com `DPS-referencia.xml`.
- XSD de produção e de homologação: DPS mínima (prestador CNPJ, tomador CPF, serviço, ISSQN) e completa (tomador exterior, `tribFed`, `totTrib`, `subst`, IBS/CBS).
- `idDPS`: CNPJ e CPF (zeros à esquerda), série e número no tamanho certo, Id do objeto ignorado.
- Obrigatório vazio lança `Campo obrigatório vazio`.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. Referência e XSD batem.
