#!/usr/bin/env node
// Estima a ordem de crescimento pelo teste da dobra. Sem dependências; Node 18+.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const AJUDA = `Uso:
  node crescimento.mjs caso.mjs [--tamanhos 1000,2000,4000] [--repeticoes 5] [--limite 2000] [--json]
  node crescimento.mjs --csv tempos.csv [--json]

caso.mjs exporta:
  export const gerar = (n) => ...          // cria a entrada (fora da medição)
  export const executar = (entrada) => ... // o que será medido; pode ser async

tempos.csv: linhas "n,ms" (com ou sem cabeçalho). Serve para PHP, SQL ou memória (use bytes no lugar de ms).
--limite: para de dobrar quando uma execução passa deste tempo em ms (padrão 2000).
Para algoritmos exponenciais, informe tamanhos pequenos: --tamanhos 16,18,20,22,24`

const RUIDO_MS = 0.5
// Calibrada com algoritmos de classe conhecida: com 0,15 a classe certa às vezes ficava de fora.
const TOLERANCIA = 0.3
const CLASSES = {
  '1': () => 1,
  'log n': (n) => Math.log2(n),
  '√n': (n) => Math.sqrt(n),
  'n': (n) => n,
  'n log n': (n) => n * Math.log2(n),
  'n√n': (n) => n * Math.sqrt(n),
  'n²': (n) => n ** 2,
  'n² log n': (n) => n ** 2 * Math.log2(n),
  'n³': (n) => n ** 3,
}

const sair = (msg) => { console.error(msg); process.exit(1) }

function reta(xs, ys) {
  const mx = xs.reduce((a, b) => a + b) / xs.length
  const my = ys.reduce((a, b) => a + b) / ys.length
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  const inclinacao = sxy / sxx
  const residuo = Math.max(0, syy - inclinacao * sxy)
  const erro = xs.length > 2 ? Math.sqrt(residuo / (xs.length - 2) / sxx) : 0 // erro padrão da inclinação
  return { inclinacao, erro, r2: syy === 0 ? 1 : (sxy ** 2) / (sxx * syy) }
}

async function medir({ gerar, executar }, tamanhos, repeticoes, limite) {
  const automatico = !tamanhos
  const lista = tamanhos ?? Array.from({ length: 18 }, (_, i) => 128 * 2 ** i)
  for (let i = 0; i < 30; i++) await executar(await gerar(lista[0])) // aquece o JIT
  const pontos = []
  for (const n of lista) {
    const tempos = []
    for (let r = 0; r < repeticoes; r++) {
      const entrada = await gerar(n) // nova a cada vez: executar() pode alterar a entrada
      const inicio = performance.now()
      await executar(entrada)
      tempos.push(performance.now() - inicio)
      if (tempos.at(-1) > limite) break
    }
    // O mínimo sofre menos que a média com coletor de lixo e outros processos.
    pontos.push({ n, ms: Math.min(...tempos) })
    if (automatico && pontos.at(-1).ms * 2 > limite) break
  }
  return pontos
}

function lerCsv(arquivo) {
  return readFileSync(arquivo, 'utf8').split(/\r?\n/)
    .map((l) => l.split(/[,;\t]/).map((c) => Number(c.trim() || NaN)))
    .filter(([n, v]) => n > 0 && v > 0)
    .map(([n, ms]) => ({ n, ms }))
    .sort((a, b) => a.n - b.n)
}

function analisar(pontos, corte) {
  const tabela = pontos.map((p, i) => {
    const ant = pontos[i - 1]
    const expoente = ant ? Math.log(p.ms / ant.ms) / Math.log(p.n / ant.n) : null
    return { ...p, razao: ant ? p.ms / ant.ms : null, expoente, ruido: p.ms < corte }
  })
  // Só a cauda: tamanhos pequenos são dominados por constantes e ruído.
  const validos = tabela.filter((p) => !p.ruido).slice(-5)
  const avisos = []
  if (validos.length < 3) {
    return { tabela, expoente: null, classes: [], avisos: ['Poucos pontos acima do ruído (mínimo 3). Aumente os tamanhos ou, se a função for rápida demais (log n, constante), repita-a num laço fixo dentro de executar().'] }
  }
  const x = validos.map((p) => p.n), logX = x.map(Math.log), logY = validos.map((p) => Math.log(p.ms))
  const potencia = reta(logX, logY), expo = reta(x, logY)

  if (potencia.inclinacao > 3.5 && expo.r2 > potencia.r2) {
    return { tabela, expoente: potencia.inclinacao, classes: [`~${Math.exp(expo.inclinacao).toFixed(2)}ⁿ (exponencial)`], avisos }
  }
  // Medição ruidosa aceita mais classes, para não fingir uma precisão que não existe.
  const tolerancia = Math.max(TOLERANCIA, potencia.erro)
  const classes = Object.entries(CLASSES)
    .map(([nome, f]) => ({ nome, erro: Math.abs(reta(logX, x.map((n) => Math.log(f(n)))).inclinacao - potencia.inclinacao) }))
    .filter((c) => c.erro <= tolerancia)
    .sort((a, b) => a.erro - b.erro)
    .map((c) => c.nome)

  const locais = validos.slice(1).map((_, i) => (logY[i + 1] - logY[i]) / (logX[i + 1] - logX[i]))
  if (Math.max(...locais) - Math.min(...locais) > 0.5) {
    avisos.push('O expoente varia entre os tamanhos: há ruído ou mudança de regime (cache, coletor de lixo, otimização interna). Olhe a tabela, não só o resumo.')
  }
  if (locais.every((e, i) => !i || e > locais[i - 1]) && locais.at(-1) - locais[0] > 0.3) {
    avisos.push('O expoente sobe a cada tamanho: um termo maior ainda não dominou (por exemplo, n queries + n² cópias). A classe real é pior que a lista; teste tamanhos maiores.')
  }
  if (!classes.length) avisos.push('Nenhuma classe simples combina. Teste tamanhos maiores ou revise o caso.')
  if (classes.length > 1) avisos.push('Mais de uma classe é compatível. Medição não separa fatores logarítmicos; decida pela derivação.')
  return { tabela, expoente: potencia.inclinacao, classes, avisos }
}

let opcoes
try {
  opcoes = parseArgs({
    allowPositionals: true,
    options: {
      csv: { type: 'string' }, tamanhos: { type: 'string' },
      repeticoes: { type: 'string', default: '5' }, limite: { type: 'string', default: '2000' },
      json: { type: 'boolean' }, ajuda: { type: 'boolean', short: 'h' },
    },
  })
} catch (e) { sair(`${e.message}\n\n${AJUDA}`) }
const { values: v, positionals } = opcoes
if (v.ajuda) { console.log(AJUDA); process.exit(0) }
if (!v.csv && !positionals[0]) sair(AJUDA)

let pontos
if (v.csv) {
  if (!existsSync(v.csv)) sair(`Arquivo não encontrado: ${v.csv}`)
  pontos = lerCsv(v.csv)
} else {
  if (!existsSync(positionals[0])) sair(`Arquivo não encontrado: ${positionals[0]}`)
  const caso = await import(pathToFileURL(resolve(positionals[0])).href)
  if (typeof caso.gerar !== 'function' || typeof caso.executar !== 'function') sair('O arquivo precisa exportar gerar(n) e executar(entrada).')
  const tamanhos = v.tamanhos?.split(',').map(Number)
  const repeticoes = Number(v.repeticoes), limite = Number(v.limite)
  if (tamanhos?.some((n, i) => !(n > 0) || (i && n <= tamanhos[i - 1]))) sair('--tamanhos deve ser uma lista crescente de números positivos.')
  if (!(repeticoes >= 1) || !(limite > 0)) sair('--repeticoes e --limite devem ser positivos.')
  pontos = await medir(caso, tamanhos, repeticoes, limite)
}

const r = analisar(pontos, v.csv ? 0 : RUIDO_MS)
if (v.json) {
  console.log(JSON.stringify(r, null, 2))
} else {
  console.log('| n | valor | razão | expoente |\n|---|---|---|---|')
  for (const p of r.tabela) {
    console.log(`| ${p.n} | ${p.ms.toPrecision(4)}${p.ruido ? ' (ruído)' : ''} | ${p.razao?.toFixed(2) ?? '–'} | ${p.expoente?.toFixed(2) ?? '–'} |`)
  }
  if (r.expoente !== null) console.log(`\nExpoente na cauda: ${r.expoente.toFixed(2)}`)
  if (r.classes.length) console.log(`Compatível com: ${r.classes.join(', ')}`)
  for (const a of r.avisos) console.log(`Aviso: ${a}`)
  console.log('Vale só para a entrada gerada; não prova pior caso.')
}
