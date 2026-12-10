# Plano: emissão de CT-e OS (modelo 67, versão 4.00) em Node.js + TypeScript

## Contexto

O objetivo é emitir CT-e OS a partir de Node, sem depender do ACBr em Delphi.
O fonte ACBr em `<acbr>` serve só de referência.
Escopo combinado:
- autorização;
- status do serviço;
- consulta de protocolo;
- cancelamento.

Fica de fora:
- impressão do DACTE;
- modais além do rodoviário (`rodoOS`);
- contingência (EPEC, FSDA, SVC).

O projeto novo fica num repositório próprio.

Cada parte abaixo cabe em uma sessão. Cada parte termina com teste passando.
Cada sessão também atualiza `PROGRESSO.md` com:
- o que ficou pronto;
- o que falta;
- os desvios em relação ao ACBr.

A sessão seguinte começa lendo esse arquivo.

## Decisões técnicas

| Necessidade | Escolha | Motivo |
|---|---|---|
| Montar o XML | Montador de texto próprio, com tags em ordem fixa e escape de `& < > "` | A ordem das tags é exigida pelo XSD. Texto previsível facilita a canonicalização da assinatura. |
| Assinatura XML-DSig | `xml-crypto` | Já faz C14N inclusivo, assinatura `enveloped`, RSA-SHA1 e digest SHA1. |
| Ler o certificado A1 (.pfx) | `node-forge` | O OpenSSL 3 do Node recusa PFX com cifra antiga, o que é comum em A1. |
| HTTP com certificado cliente | `https` nativo, com `Agent({ pfx, passphrase, minVersion: 'TLSv1.2' })` | Sem dependência extra. |
| Compactar o envio | `zlib.gzipSync` + base64 nativos | Já vem no Node. |
| Ler as respostas | `fast-xml-parser` | É leve e não exige compilação nativa. |
| Validar contra o XSD | `xmllint-wasm` | Não exige compilação nativa no Windows. Uso só em teste e diagnóstico. |
| Testes | `node:test` + `tsx` | Já vem no Node, sem framework extra. |

## Referências no ACBr

Caminhos relativos a `<acbr>\Fontes\ACBrDFe\`.

| Assunto | Onde ver |
|---|---|
| Ordem das tags do CT-e OS | `ACBrCTe\Base\ACBrCTe.XmlWriter.pas`. Raiz em `:4523-4656`. Ramo OS em `Gerar_InfCTe :459-484`. |
| Grupos IBS/CBS da reforma tributária | `ACBrDFe.RTC.XmlWriter.pas`. Para o CT-e OS, `gIBSCBS` só sai com CST 000, 200 ou 222 (`:349`). |
| Campos do modelo | `ACBrCTe\Base\ACBrCTe.Classes.pas`, cerca de 30 classes usadas pelo OS (`TIde :142` … `TinfCTeSupl :2274`) |
| Chave de acesso e cCT | `ACBrDFeUtil.pas:184-237`. O Módulo 11 fica em `..\ACBrDiversos\ACBrValidador.pas:644`. |
| Fuso por UF | `..\ACBrComum\ACBrUtil.DateTime.pas:283-315` |
| Remover acentos | `ACBrXmlBase.pas:161` (`FiltrarTextoXML`) |
| Fluxo de assinatura e QR Code | `ACBrCTe\ACBrCTeConhecimentos.pas:298-368`. QR Code em `ACBrCTe\ACBrCTe.pas:345-375`. |
| Envelope SOAP | `ACBrDFeWebService.pas:318-347` |
| Recepção do OS | `ACBrCTe\ACBrCTeWebServices.pas:1006-1407` |
| URLs por UF | `ACBrCTe\ACBrCTeServicos.ini`. As seções `[CTeOS_*]` só redirecionam com `Usar=` para as seções `CTe_*`. |
| Status, consulta, evento | `ACBrCTeWebServices.pas` linhas `:699`, `:2147`, `:3080`. Evento em `ACBrCTe\Base\Servicos\ACBrCTe.EnvEvento.pas`. |
| XML de referência | `<acbr>\Testes\Recursos\CTe\XMLCompleto_CTeOS_400.xml` |
| Schemas XSD | `<acbr>\Exemplos\ACBrDFe\Schemas\CTe\` |

---

## Parte 1: base do projeto e utilitários

1. Criar o projeto com:
   - `package.json`;
   - `tsconfig.json` em modo `strict`;
   - script `npm test` rodando `node --test --import tsx`.
2. Copiar os XSD de `Schemas\CTe\` para `schemas/`. Nomes em minúsculas, como no disco: `cteOS_v4.00.xsd`. No Linux a diferença de maiúsculas importa.
3. Copiar `ACBrCTeServicos.ini` para `data/`.
4. Criar `src/model.ts` com os tipos TypeScript dos grupos usados pelo OS:
   - `ide`, `compl`, `emit`, `toma`, `vPrest`, `imp` (com as variantes de ICMS e `infTribFed`), `infCTeNorm` (`infServico`, `infDocRef`, `seg`, `rodoOS`, `cobr`, `infGTVe`), `autXML`, `infRespTec`;
   - enums como uniões de strings (`tpServ`: `'6' | '7' | '8'`, …).
5. Criar `src/util.ts` com:
   - `modulo11`;
   - `gerarCCT`, que sorteia 8 dígitos, diferentes de `nCT` e fora da lista bloqueada (11111111, 12345678…);
   - `gerarChave(cUF, dhEmi, cnpj, serie, nCT, tpEmis, cCT)`, que devolve a chave de 44 dígitos;
   - `dataHoraComFuso(date, uf)`;
   - `dec(v, casas)`;
   - `limparTexto`, que tira acentos, troca caracteres fora de 32..126 por espaço, junta espaços duplos e apara as pontas.
6. Testes: a chave e o cDV de `XMLCompleto_CTeOS_400.xml` devem bater: `35240118760500000000670010000000011434778690`, com cDV `0`.

## Parte 2: gerar o XML do CT-e OS, sem IBS/CBS

1. Criar `src/xml.ts`, um montador mínimo com:
   - `tag(nome, valor, { obrigatorio })`, que omite a tag vazia ou zero quando ela é opcional;
   - `grupo(nome, filhos, attrs)`.
2. Criar `src/gerar.ts` com `gerarCTeOS(cte): string`, na ordem do `ACBrCTe.XmlWriter.pas`. Pontos de atenção:
   - `indIEToma` vem logo depois de `tpServ`;
   - não existem `toma3`/`toma4`, `IEST`, `nAver` nem `infCteAnu`;
   - `infModal versaoModal="4.00"` com `rodoOS` só sai quando `tpServ` é diferente de 7;
   - `infFretamento` só sai quando `tpServ` é 6;
   - `qCarga` usa 4 casas decimais. Os outros valores usam 2.
3. A função sempre recalcula a chave, o `Id="CTe…"` e o `cDV`.
4. Testes:
   - comparar com `XMLCompleto_CTeOS_400.xml`, sem `infCTeSupl` e sem `Signature`, e com o mesmo `dhEmi` e `cCT`;
   - validar a saída com `cteOS_v4.00.xsd` e `cteModalRodoviarioOS_v4.00.xsd`.

## Parte 3: grupos IBS/CBS da reforma tributária

O plano assume que hoje, em 2026-11-11, o grupo é opcional em homologação. Isso não foi verificado e pode ter mudado. Vale confirmar na nota técnica vigente antes desta parte.

1. Acrescentar ao modelo e ao gerador, a partir de `ACBrDFe.RTC.XmlWriter.pas`:
   - `IBSCBS` (`CST`, `cClassTrib`, `gIBSCBS`, `gIBSUF`, `gIBSMun`, `gCBS`, `gRed`, `gDif`, `gTribRegular`, `gTribCompraGov`);
   - `vTotDFe`;
   - `gCompraGov` e `tpPagAnt` dentro de `ide`;
   - `pgtoVinc`.
2. Ao portar, corrigir uma falha do ACBr: com CST fora de 000/200/222 e `gTribSN` preenchido, o ACBr provavelmente quebra, porque acrescenta filhos a um grupo que não existe (`RTC.XmlWriter.pas:351`).
3. Teste: um caso com CST 000 deve passar no XSD.

## Parte 4: certificado, assinatura e QR Code

1. Criar `src/certificado.ts`. Ele lê o `.pfx` com `node-forge` e devolve:
   - a chave privada em PEM;
   - o certificado em PEM;
   - a data de validade.
   Certificado vencido gera erro antes de qualquer envio.
2. Criar `src/assinar.ts` com `assinar(xml, raiz, elemento)`:
   - assina o elemento com Id, `infCte` no CT-e e `infEvento` no evento;
   - usa C14N `http://www.w3.org/TR/2001/REC-xml-c14n-20010315`, RSA-SHA1 e digest SHA1;
   - aplica as transformações `enveloped-signature` e depois `c14n`;
   - usa `Reference URI="#CTe…"`;
   - inclui em `X509Data` só o certificado, sem a cadeia;
   - coloca `Signature` sem prefixo, como último filho da raiz.
3. Criar `src/qrcode.ts`. A URL vem da chave `URL-QRCode` da seção `CTe_<UF>_<P|H>`. Atenção: é a seção do CT-e, não a do OS. O formato é `<url>?chCTe=<chave>&tpAmb=<1|2>`.
4. Ordem final do documento:
   1. `infCte`;
   2. `infCTeSupl`, com `qrCodCTe` em CDATA;
   3. `Signature`.
   O QR Code entra depois de assinar. Isso funciona porque fica fora de `infCte`.
5. Testes:
   - verificar a assinatura com o próprio `xml-crypto`;
   - validar no XSD;
   - se possível, assinar o mesmo XML no ACBr e comparar o `DigestValue`.

## Parte 5: endereços, cliente SOAP e status do serviço

1. Criar `src/servicos.ts`. Ele lê o `.ini`, monta a seção `CTeOS_<UF>_<P|H>` e segue os `Usar=`, com proteção contra ciclo.
   - A chave da URL é `<Servico>_<versao>`, por exemplo `CTeRecepcaoOS_4.00`.
   - Se a versão exata faltar, usa a maior versão que não passe da pedida.
2. Criar `src/soap.ts` com `chamar(url, namespace, acao, corpo, pfx)`. Ele envia:
   - envelope `soap12`, sem header;
   - `<cteDadosMsg xmlns="<namespace>">` no corpo;
   - cabeçalho `Content-Type: application/soap+xml; charset=utf-8`;
   - cabeçalho `SOAPAction` separado.
   Ele devolve o conteúdo de `<…Result>`.
3. Criar `statusServico(uf, tpAmb)` com:
   - serviço `CTeStatusServicoV4`;
   - ação `…/cteStatusServicoCT`;
   - sucesso com cStat 107.
4. Teste real em homologação: o status responde 107 para a UF do emitente. É a primeira validação de mTLS e endereços.

## Parte 6: enviar o CT-e OS

1. Criar `src/autorizar.ts` com `autorizar(cte, cfg)`. Passos:
   1. gerar o XML;
   2. assinar;
   3. acrescentar o QR Code;
   4. validar no XSD (opcional);
   5. compactar com gzip e codificar em base64. O limite é de 500 KB.
   6. chamar `CTeRecepcaoOSV4` com a ação `…/cteRecepcaoOS`. O envio é sempre síncrono na 4.00.
2. Ler o `retCTeOS`:
   - `cStat` e `xMotivo` do lote;
   - `protCTe/infProt`.
   Autorizado é `protCTe.cStat` igual a 100 ou 150.
3. Montar o `cteOSProc` juntando os textos:
   - `<cteOSProc xmlns="…/cte" versao="4.00">`;
   - o XML assinado;
   - o `protCTe` exatamente como veio;
   - `</cteOSProc>`.
4. Opcional: comparar `digVal` com o `DigestValue` local.
5. Retorno da função: `{ autorizado, cStat, xMotivo, nProt, chave, xmlProc }`. Rejeição volta como resultado, não como exceção.
6. Teste real em homologação: emitir um CT-e OS rodoviário e guardar o `cteOSProc`.

## Parte 7: consulta de protocolo e cancelamento

1. Criar `consultar(chave)`:
   - serviço `CTeConsultaV4`, ação `…/cteConsultaCT`;
   - envia `consSitCTe` com `xServ=CONSULTAR`;
   - o modelo e a UF vêm da própria chave.
2. Criar `cancelar(chave, nProt, xJust, nSeqEvento = 1)`:
   - monta `eventoCTe` com `infEvento Id="ID110111<chave><nSeq 3 dígitos>"` e `evCancCTe` (`descEvento=Cancelamento`, `nProt`, `xJust` de 15 a 255 caracteres);
   - assina `infEvento`;
   - envia para `CTeRecepcaoEventoV4`, ação `…/cteRecepcaoEvento`;
   - sucesso com cStat 135 (aceita também 134 e 136);
   - monta o `procEventoCTe`.
3. Particularidade do MT (UF 51): o envelope do evento usa o prefixo `soap:` no lugar de `soap12:`.
4. Teste real em homologação: consultar e cancelar o CT-e emitido na parte 6.

## Parte 8: acabamento

1. Organizar as mensagens de erro:
   - certificado inválido;
   - tempo esgotado;
   - SEFAZ fora do ar;
   - rejeição com cStat.
2. Devolver os alertas que o ACBr só registra, como IE inválida, como `avisos[]`.
3. Escrever um `README` com um exemplo de uso de ponta a ponta.

---

## Verificação

1. `npm test` em toda parte. Cobre:
   - utilitários;
   - XML igual ao arquivo de referência;
   - XSD;
   - assinatura verificável.
2. Da parte 5 em diante, testes reais em homologação (`tpAmb=2`). Eles exigem:
   - um certificado A1 de teste;
   - um CNPJ habilitado em homologação na UF do emitente.
3. Critério de pronto: emitir, consultar e cancelar um CT-e OS rodoviário em homologação, só pelo código Node.
