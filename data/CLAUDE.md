# data/

## Propósito

`ACBrCTeServicos.ini`: as URLs dos webservices do CT-e por UF e ambiente, copiado de `<acbr>\Fontes\ACBrDFe\ACBrCTe\ACBrCTeServicos.ini` **sem alteração**. Lido por `src/comum/servicos.ts`, que escolhe o arquivo pelo modelo (`ARQUIVO`). `ACBrNFeServicos.ini`: o mesmo para a NF-e (modelo `'NFe'`), copiado de `…\ACBrNFe\ACBrNFeServicos.ini`; além das UFs, tem as seções `NFe_AN_*` (eventos e distribuição) e `NFe_SVRS_*`, pedidas com `'AN'` e `'SVRS'` no lugar da UF. As seções `NFCe_*` não são usadas. `ACBrBPeServicos.ini`: o mesmo para o BP-e, copiado de `…\ACBrBPe\ACBrBPeServicos.ini`, modelos `'BPe'` e `'BPeTM'`, versão `'1.00'`. As seções `BPeTM_*` só têm `Usar=BPe_*`; `BPeRecepcaoTM_1.00` existe nas UFs próprias (MG, MS, MT, PR, SP) e na `BPe_SVRS_*` (o `SVAN` redireciona para lá). `BPe_AN_*` e `BPe_SVC-*` têm as chaves vazias. `ACBrMDFeServicos.ini`: o mesmo para o MDF-e (modelo `'MDFe'`, versão `'3.00'`), copiado de `…\ACBrMDFe\ACBrMDFeServicos.ini`; as 27 UF só têm `Usar=MDFe_SVRS_*` e não existe `MDFe_AN_*`: a distribuição usa `SVRS`. Documento novo: copie o `.ini` dele do ACBr para cá e acrescente os modelos em `ARQUIVO`. Ver [`src/CLAUDE.md`](../src/CLAUDE.md) §Endereços e transporte SOAP.

`icp-brasil-v10.pem`: a raiz ICP-Brasil v10 (SHA-1 `6C155ED7271A904A0DC040F0C857FF53BF6DB290`, vence em 2032-07-01), que `src/comum/soap.ts` soma às CAs confiáveis. Em 2026-12-01, 54 servidores dos `.ini` usavam essa raiz (SP, SVRS, PR, MT…); MG e o Ambiente Nacional usam raízes públicas que o Node já tem. Exportada do repositório do Windows e conferida com `http://acraiz.icpbrasil.gov.br/credenciadas/RAIZ/ICP-Brasilv10.crt`. Para trocar, baixe do ITI e confira a impressão digital; o teste em `test/soap.test.ts` fixa a atual.

`serpro-ar46-ov-tls-ca-2025.pem`: a intermediária `AC SERPRO AR46 OV TLS CA 2025` (SHA-1 `F88AB54A8D4819790D19FACE63720F651E7BC2E8`, vence em 2030-10-15), emitida pela `GlobalSign Root R46`, que o Node já traz. Em 2026-12-04 a homologação do Ambiente Nacional (`hom1.nfe.fazenda.gov.br`, distribuição DF-e) mandava só o certificado do servidor, sem ela, e a conexão falhava com `UNABLE_TO_VERIFY_LEAF_SIGNATURE`; produção (`www1`) manda a cadeia completa. Baixada de `http://secure.globalsign.com/cacert/acserproar46ovtlsca2025.crt` (a URL do emissor no certificado do servidor). Quando o servidor trocar de certificado, confira se ainda é esta a emissora; o teste fixa a impressão digital.

## Como o arquivo funciona

- **Seção** `[<modelo>_<UF>_<P|H>]`: `P` produção, `H` homologação. Ex.: `[CTe_SP_H]`, `[CTeOS_MG_P]`, `[CTe_SVRS_H]`.
- **Chave de serviço** `<Servico>_<versao>=<url>`: ex.: `CTeRecepcaoOS_4.00=https://…/CTeRecepcaoOSV4.asmx`.
- **`Usar=<outra seção>`**: redireciona o que faltar. As seções `CTeOS_*` quase só têm `Usar=CTe_*`, e UFs sem webservice próprio apontam para `CTe_SVRS_*`.
- **Chaves avulsas**: `URL-QRCode`, `URL-ConsultaCTe`.

Exemplo de resolução da URL de autorização em TO, homologação:

```
CTeOS_TO_H ──Usar=──▶ CTe_TO_H ──Usar=──▶ CTe_SVRS_H ──▶ CTeRecepcaoOS_4.00=…
```

## Pontos de atenção

- **Codificação `latin1`** (o arquivo vem do Delphi). Comentários começam com `;`.
- **Nomes de chave ignoram maiúsculas**, como no INI do Delphi; `src/comum/servicos.ts` guarda tudo em minúsculas.
- **Valores com espaço no fim** existem (`URL-QRCode=…/qrCode `); o leitor apara.
- **Versão por fallback**: sem `_4.00`, vale a maior versão menor que a pedida (ex.: `_3.00`). Uma URL `_4.00` ausente pode levar silenciosamente ao serviço 3.00, que não aceita o layout 4.00.
- **CT-e modelo 57**: autorização em `CTeRecepcaoSinc_4.00` e `CTeRecepcaoSimp_4.00` da seção `CTe_<UF>`; EPEC em `RecepcaoEventoAN`; crédito presumido no `RecepcaoEvento` de `CTe_SVRS_*`; distribuição em `CTeDistribuicaoDFe_1.00` de `CTe_AN_*`; cadastro em `CTeConsultaCadastro_3.00` (a única versão; quando ela existe vazia, `urlServico` segue o `Usar=`). Em várias seções `CTeRecepcaoSinc_3.00` existe vazia: a versão pedida é sempre a 4.00.
- **A URL do QR Code fica na seção do CT-e** (`CTe_*`), não na do OS. No BP-e, `URL-QRCode` e `URL-ConsultaBPe` ficam em `BPe_<UF>`, e o DABPe as lê de lá.

## Como modificar com segurança

- [ ] Não editar à mão. A SEFAZ muda URLs; atualize copiando o arquivo novo do ACBr inteiro.
- [ ] Depois de atualizar: `npm test` (os testes de `urlServico` e `urlQRCode` fixam URLs de SP e SVRS) e o status real em homologação nas UFs usadas.
- [ ] URL corrigida por conta própria (sem vir do ACBr)? Registre em `PROGRESSO.md` §Desvios, porque a próxima cópia do ACBr vai sobrescrevê-la.
