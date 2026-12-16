# Sincronizações com o ACBr (SVN trunk2)

A última linha é a revisão base da próxima rodada de `/atualizar-acbr`.

| Data | De | Para | Resumo |
|---|---|---|---|
| 2026-11-16 | — | 49082 | Porte inicial: CT-e OS, NF-e e BP-e TM feitos sobre o checkout em r49082 (2026-11-10) |
| 2026-11-27 | 49082 | 49415 | NT 2026/004 v1.01, 2026/005 e 2026.008: 6 XSD, `tpRegimeIBSCBS`, `gTribSN`, `gMultaJuros` (CT-e), `cAtivSN` e débito 06 com ICMS previsto (NF-e), `vTotDFe` na gratuidade (BP-e TM). Detalhes no `PROGRESSO.md` de cada documento |
| 2026-12-03 | 49415 | 49538 | NT 2026/005 pelas regras do ACBr (`gIBSCBS` e `gTribSN` pelo CRT e `tpRegimeIBSCBS`) nos 3 documentos, `pDevTrib` com 4 casas, cStat 120 autorizado (NF-e), fatura sem duplicatas no DANFE da reforma. Sem XSD nem `.ini` novos |
| 2026-12-16 | 49538 | 49825 | Padrão `fggSomentegIBSCBS` (`gIBSCBS` sempre, `gTribSN` nunca; NT nas `regrasNT2026005`) nos 3 documentos; NF-e: NT 2025.002 v1.60 e 2026.004 v1.02 (grupos novos de IBS/CBS, item, emitente e destinatário, `gPagAntecipado` no item, débito 09, DANFE com dados adicionais em Arial 9); NFS-e: DPS e evento 1.02 na produção restrita e chave alfanumérica. 4 XSD do CT-e/NF-e e 10 da NFS-e. Sem `.ini` novos |
