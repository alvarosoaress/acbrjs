import { test } from 'node:test';
import assert from 'node:assert/strict';
import { larguraTexto, quebrarTexto } from '../src/comum/pdf.ts';

// Corte antigo, um caractere por vez a partir do fim (custo cúbico): serve de oráculo para textos curtos.
function antigo(conteudo: string, larguraPx: number, altura: number): string[] {
  const cabe = (s: string) => larguraTexto(s, altura) <= larguraPx + 1e-9;
  const linhas: string[] = [];
  for (const paragrafo of conteudo.split('\n')) {
    let atual = '';
    for (let palavra of paragrafo.split(' ')) {
      const junto = atual ? `${atual} ${palavra}` : palavra;
      if (cabe(junto)) { atual = junto; continue; }
      if (atual) linhas.push(atual);
      while (!cabe(palavra) && palavra.length > 1) {
        let n = palavra.length - 1;
        while (n > 1 && !cabe(palavra.slice(0, n))) n--;
        linhas.push(palavra.slice(0, n));
        palavra = palavra.slice(n);
      }
      atual = palavra;
    }
    linhas.push(atual);
  }
  return linhas;
}

test('quebrarTexto: mesmas linhas do corte antigo, com palavra maior que a linha', () => {
  const casos = [
    'texto normal que quebra em varias linhas sem palavra longa nenhuma aqui',
    'curto ' + 'X'.repeat(200) + ' fim de frase',
    'W'.repeat(95) + '\n' + 'i'.repeat(300) + ' ' + 'mW'.repeat(40),
    'a'.repeat(1),
  ];
  for (const t of casos) for (const larg of [60, 150, 330]) {
    assert.deepEqual(quebrarTexto(t, larg, 10), antigo(t, larg, 10), `${larg}px: ${t.slice(0, 20)}`);
  }
});

test('quebrarTexto: caractere mais largo que a caixa não entra em laço', () => {
  assert.deepEqual(quebrarTexto('WWW', 1, 10), ['W', 'W', 'W']);
  assert.deepEqual(quebrarTexto('WWW', 1, 10), antigo('WWW', 1, 10));
});

test('quebrarTexto: 5.000 caracteres sem espaço em menos de 2 s', () => {
  const t0 = performance.now();
  const linhas = quebrarTexto('abcdefghij'.repeat(500), 330, 10);
  const ms = performance.now() - t0;
  console.log(`quebrarTexto 5000 chars: ${ms.toFixed(0)} ms`);
  assert.equal(linhas.join(''), 'abcdefghij'.repeat(500));
  assert.ok(ms < 2000, `${ms} ms`);
});
