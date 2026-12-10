# Parte 05: DABPe TM

**Objetivo:** `gerarDABPeTM(xmlProc)` devolve o PDF do BP-e TM.

**Pré-requisito:** parte 02 pronta. Um `bpeTMProc` real (parte 03) ajuda a conferir, mas não é obrigatório.

## Referência de layout

O ACBr **não imprime** BP-e TM. O layout é próprio (pdfmake, A4 retrato). Ele não é normativo: a NT 2020.002 não define DABPe TM.

Blocos, nesta ordem, numa moldura única; os três primeiros repetem a cada página:

1. **Emitente:** `xNome`, CNPJ, IE, endereço, município-UF, CEP, telefone (`enderEmit/fone`).
2. **Título:** "DABPe TM - Documento Auxiliar do Bilhete de Passagem Eletrônico Transporte Metropolitano". Faixas: "BP-e TM CANCELADO", "EMITIDA EM AMBIENTE DE HOMOLOGAÇÃO - SEM VALOR FISCAL".
3. **Identificação da viagem:** linha (`prefixo`), veículo (`placa`), `UFIniViagem » UFFimViagem`.
4. **Viagens**, um bloco por `det`: origem e destino (código IBGE), roleta inicial e final, passageiros, tabela de `Comp` (`xNome`, `qComp`) e valor da viagem (`vBP`).
5. **Total:** `qPass` passageiro(s) e `vTotDFe` (sem ele, `vBP`).
6. **Consulta:** `URL-ConsultaBPe` do `.ini` e a chave em grupos de 4.
7. **Protocolo:** número, série, emissão, `nProt`, `dhRecbto`, `dCompet`.
8. **Cancelamento**, se informado: protocolo, data, justificativa.
9. **QR Code:** montado como o `GetURLQRCode` do ACBr (`ACBrBPe.pas:374-400`), da seção `BPe_<UF>` do `.ini`.
10. **Observação:** `infAdic/infCpl`.

## Decisões de layout

| Alternativa | Aqui | Por quê |
|---|---|---|
| Nome da linha, nome do município, tipo de passageiro e logo vêm do banco | Só o que está no XML. Logo, nomes de município e de linha entram como opções de `gerarDABPeTM` | A biblioteca não conhece banco de cliente (regra 12) |
| QR e URL gravados na emissão | Montados do `.ini` pela chave | É o que o ACBr faz |
| Fonte Roboto, rodapé com marca | Times/Helvetica do PDF, sem marca | Padrão do DACTE e do DANFE (`src/comum/pdf.ts`) |
| Cancelamento lido do banco | Opção `cancelamento?: { nProt, dhEvento, xJust }` ou o `procEventoBPe` | Mesmo motivo |

## Entregas

1. **`src/bpe/dabpe.ts`:** `gerarDABPeTM(xmlProc, opcoes?)` → `Buffer` do PDF. Reaproveitar `src/comum/pdf.ts`, `pdfDados.ts` e `qrcode`.
2. Exportar em `src/bpe/index.ts`.

## Testes

`test/bpe/dabpe.test.ts`:
- Gera PDF não vazio a partir do XML de referência + `protBPe` simulado.
- Texto do PDF contém a chave em grupos e a faixa de homologação.
- Com 3 `detBPeTM` e muitas viagens, o PDF tem mais de uma página.
- Grava em `saida/` para conferência no olho; peça ao usuário para conferir o PDF.

## Critério de pronto

`npm test` e `npm run typecheck` verdes. O usuário aprovou o PDF no olho.
