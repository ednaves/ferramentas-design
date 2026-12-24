// Vazado no padrão do kit (2026-12-15): painel único com abas; roda antes do app.js.
import { painel, svg as icone } from '../comum/kit.js?v=2';
const $ = (s) => document.querySelector(s);
const dir = $('#dir'), esq = $('#esq');
const P = painel($('#painel'), { chave: 'vazado', lado: $('#lado'), abas: [['padrao', 'Padrão']], busca: false });
P.aba('padrao').append(dir); P.lado.append(esq);
$('#bAjuda').append(icone('ajuda'));
$('#bModelos').append(icone('grade'), 'Modelos');
$('#bExportar').append(icone('baixar'), 'Exportar');
