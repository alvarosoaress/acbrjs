# Parte 07: assinatura, XSD e status do serviço

**Objetivo:** assinar a NF-e, validar no XSD e consultar o status do serviço na SEFAZ.

**Pré-requisito:** parte 06 pronta em `PROGRESSO.md`.

## Ler antes

- `src/comum/assinar.ts` (24 linhas), `test/assinar.test.ts`
- `src/cte/status.ts` (42 linhas), `src/cte/xsd.ts` (12 linhas)
- `src/comum/soap.ts`: `chamar`, `envelope`
- `test/CLAUDE.md`: variáveis dos testes reais
- `test/soap.test.ts:45`: teste real de status

## Referência no ACBr

- `<acbr>\Fontes\ACBrDFe\ACBrNFe\ACBrNFeWebServices.pas:829-982`: `TNFeStatusServico`
- Serviço `http://www.portalfiscal.inf.br/nfe/wsdl/NFeStatusServico4`, ação `nfeStatusServicoNF`
- Corpo: `<consStatServ xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><tpAmb/><cUF/><xServ>STATUS</xServ></consStatServ>`
- Envelope sem cabeçalho SOAP, corpo em `nfeDadosMsg` (`ACBrDFeWebService.pas:318-347`)
- Chave no `.ini`: `NfeStatusServico_4.00`

## Entregas

1. **`src/nfe/xsd.ts`**: `validarNFe(xml)` = `validarXSD(xml, 'nfe/nfe_v4.00.xsd')`.
2. **`src/nfe/status.ts`**: `statusServico(uf, tpAmb, cert)`, devolvendo `cStat`, `xMotivo`, `tMed`. Sucesso é 107.
3. **Assinatura:** `assinar(gerarNFe(nfe), 'infNFe', cert)` deve funcionar sem mudar `src/comum/assinar.ts`. A `<Signature>` fica como último filho de `<NFe>`. Não há `infNFeSupl` no modelo 55 do escopo.
4. `chaveDoXML` para a NF-e (regex `Id="NFe(\d{44})"`), em `src/nfe/`.
5. Exportar em `src/nfe/index.ts`.

## Fora desta parte

Envio da nota (parte 08). QR Code.

## Testes

`test/nfe/assinar.test.ts`:
- A nota assinada com `pfxDeTeste` tem assinatura verificável (mesma checagem de `test/assinar.test.ts`).
- A nota assinada passa em `validarNFe` sem colar `Signature` falsa.
- `chaveDoXML` devolve os 44 dígitos.

`test/nfe/status.test.ts`:
- O corpo gerado é igual ao esperado e passa em `nfe/consStatServ_v4.00.xsd`.
- A leitura de um retorno simulado devolve `cStat 107`.
- **Real**, ligado por `CTE_PFX` + `CTE_PFX_SENHA`: `statusServico(NFE_UF ?? 'MG', '2', cert)` devolve 107.

A senha do certificado não está no repositório: peça ao usuário.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. O status real respondeu 107 pelo menos uma vez; registre a UF e a data.

## Ao terminar

Registrar em `planos/nfe/PROGRESSO.md`. Se o status real falhar, anote o erro exato (HTTP 500 costuma ser nome de serviço ou de ação errado).
