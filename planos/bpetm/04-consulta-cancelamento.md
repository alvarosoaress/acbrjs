# Parte 04: consulta e cancelamento

**Objetivo:** consultar a chave e cancelar um BP-e TM em homologação.

**Pré-requisito:** parte 03 pronta, com um BP-e TM autorizado.

## Ler antes

- `src/cte/consultar.ts`, `src/cte/cancelar.ts`, `src/nfe/evento.ts`
- ACBr: `ACBrBPeWebServices.pas:904-957` (consulta), `1368-1415` (evento), `Base\Servicos\ACBrBPeEnvEvento.pas:260-290`
- XSD: `consSitBPe_v1.00.xsd`, `eventoBPe_v1.00.xsd`, `evCancBPe_v1.00.xsd`, `procEventoBPe_v1.00.xsd`

## Entregas

1. **`src/bpe/consultar.ts`:** `consultar(chave, tpAmb, cert)`. Serviço `BPeConsulta`, ação `bpeConsultaBP`, corpo `consSitBPe`. Devolve `cStat` (100, 101, …), `protBPe` e eventos.
2. **`src/bpe/cancelar.ts`:** `cancelar({ chave, nProt, xJust, cnpj, tpAmb, cert, dhEvento? })`. Evento 110111, `eventoBPe` assinado em `infEvento`, serviço `BPeRecepcaoEvento`, ação `bpeRecepcaoEvento`, UF da chave. Sucesso é 135 com `procEventoBPe`.
   - Um evento base só se o cancelamento ficar grande; um evento só não justifica abstração.
3. Exportar em `src/bpe/index.ts`.

## Testes

- Corpos gerados válidos nos XSD de consulta e de evento.
- Retornos simulados: consulta 100 e 101; cancelamento 135 monta `procEventoBPe`.
- **Real**, `BPE_CHAVE`: consulta devolve 100 ou 101.
- **Real**, `BPE_CANCELAR=1` + `BPE_CHAVE` + `BPE_NPROT`: cancela 1 BP-e TM. Nunca em loop.

## Critério de pronto

Um BP-e TM consultado e cancelado em homologação. Reserve outro autorizado para consulta e DABPe, e acrescente a chave dele em "O que NUNCA fazer" do `CLAUDE.md` na parte 06.
