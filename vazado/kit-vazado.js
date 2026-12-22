// Vazado no padrão do kit (2026-12-15): painel único com abas; roda antes do app.js.
import { painel, svg as icone } from '../comum/kit.js';
const $ = (s) => document.querySelector(s);
const dir = $('#dir'), esq = $('#esq');
const P = painel($('#painel'), { chave: 'vazado', abas: [['padrao', 'Padrão'], ['peca', 'Peça']], busca: false });
P.aba('padrao').append(dir); P.aba('peca').append(esq);
$('#bAjuda').append(icone('ajuda'));
$('#bModelos').append(icone('grade'), 'Modelos');
$('#bExportar').append(icone('baixar'), 'Exportar');
