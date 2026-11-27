// Animações em loop. Cada uma recebe a fase t ∈ [0,1) e devolve uma pose; pose(0) == pose(1).
import * as THREE from 'three';

export const ANIMACOES = [
  { id: 'nenhuma', nome: 'Nenhuma', icone: 'M5 12h14' },
  { id: 'giro', nome: 'Giro', icone: 'M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4' },
  { id: 'moeda', nome: 'Moeda', icone: 'M12 4c2.2 0 4 3.6 4 8s-1.8 8-4 8-4-3.6-4-8 1.8-8 4-8z' },
  { id: 'balanco', nome: 'Balanço', icone: 'M5 15c3-6 11-6 14 0M12 5v4' },
  { id: 'pendulo', nome: 'Pêndulo', icone: 'M12 3v10M12 3l5 9M9 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0' },
  { id: 'cambalhota', nome: 'Cambalhota', icone: 'M12 5a7 7 0 1 1-7 7M5 12l-2-2m2 2l2-2' },
  { id: 'orbita', nome: 'Órbita', icone: 'M4 14c0-3 3.6-6 8-6s8 3 8 6-3.6 3-8 3-8 0-8-3zM12 4v4' },
  { id: 'pulsar', nome: 'Pulsar', icone: 'M3 12h4l2-5 3 10 2-5h7' },
  { id: 'gelatina', nome: 'Gelatina', icone: 'M5 17c0-6 3-10 7-10s7 4 7 10c-2 1-4 1-7 1s-5 0-7-1z' },
  { id: 'quicar', nome: 'Quicar', icone: 'M4 20h16M12 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6M12 6V3' },
  { id: 'queda', nome: 'Queda', icone: 'M12 3v9m0 0l-3-3m3 3l3-3M5 20h14M8 17h8' },
];

export function nomeAnimacao(id) { return ANIMACOES.find(a => a.id === id)?.nome || 'Nenhuma'; }

const TAU = Math.PI * 2;
const easeInOut = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// pico periódico (fecha o loop exatamente): 1 em t=c, decai com largura w
const pico = (t, c, w) => Math.exp((Math.cos(TAU * (t - c)) - 1) / w);

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _eixo = new THREE.Vector3();

/**
 * @param {string} id
 * @param {number} t fase [0,1)
 * @param {number} I intensidade
 * @param {{altura:number}} dim
 * @returns {{pos:THREE.Vector3, quat:THREE.Quaternion, escala:THREE.Vector3}}
 */
export function pose(id, t, I, dim, flutuar = false) {
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const escala = new THREE.Vector3(1, 1, 1);
  const h = dim.altura || 2;

  switch (id) {
    case 'giro':
      quat.setFromAxisAngle(_eixo.set(0, 1, 0), TAU * t);
      break;
    case 'moeda': {
      // pausa de frente, depois um giro completo com aceleração
      const p = clamp01((t - 0.35) / 0.65);
      quat.setFromAxisAngle(_eixo.set(0, 1, 0), TAU * easeInOut(p));
      pos.y = 0.12 * I * Math.sin(Math.PI * p);
      break;
    }
    case 'balanco':
      _e.set(0, 0.55 * I * Math.sin(TAU * t), 0.07 * I * Math.sin(TAU * 2 * t));
      quat.setFromEuler(_e);
      break;
    case 'pendulo': {
      const th = 0.42 * I * Math.sin(TAU * t);
      const py = h / 2 + 0.15; // pivô acima do topo
      quat.setFromAxisAngle(_eixo.set(0, 0, 1), th);
      pos.set(py * Math.sin(th), py * (1 - Math.cos(th)), 0);
      break;
    }
    case 'cambalhota': {
      const p = clamp01((t - 0.2) / 0.8);
      quat.setFromAxisAngle(_eixo.set(1, 0, 0), -TAU * easeInOut(p));
      pos.y = 0.45 * I * Math.sin(Math.PI * p);
      break;
    }
    case 'orbita': {
      const incl = 0.38 * Math.min(1.6, I);
      _eixo.set(Math.sin(incl), Math.cos(incl), 0).normalize();
      quat.setFromAxisAngle(_eixo, TAU * t);
      pos.set(0.12 * I * Math.cos(TAU * t), 0, 0.12 * I * Math.sin(TAU * t));
      break;
    }
    case 'pulsar': {
      const b = pico(t, 0.12, 0.012) + 0.6 * pico(t, 0.3, 0.012);
      const s = 1 + 0.13 * I * b;
      escala.set(s, s, s);
      break;
    }
    case 'gelatina': {
      const env = Math.exp(-3.2 * t) * (1 - t);
      const osc = Math.sin(TAU * 4 * t);
      const sy = 1 + 0.22 * I * env * osc;
      const sxz = 1 / Math.sqrt(sy);
      escala.set(sxz, sy, sxz);
      pos.y = -(1 - sy) * h / 2; // base fixa no chão
      _e.set(0, 0, 0.05 * I * env * Math.sin(TAU * 3 * t));
      quat.setFromEuler(_e);
      break;
    }
    case 'quicar': {
      const H = 0.65 * I;
      const y = H * (1 - Math.pow(2 * t - 1, 2));
      const sq = 0.24 * I * pico(t, 0, 0.004);
      const sy = 1 - sq, sxz = 1 + sq * 0.6;
      escala.set(sxz, sy, sxz);
      pos.y = y - (1 - sy) * h / 2;
      break;
    }
    case 'queda': {
      const H = 1.8 * Math.min(1.5, I);
      let y;
      if (t < 0.18) { const p = t / 0.18; y = H * (1 - p * p); }
      else if (t < 0.62) { const p = (t - 0.18) / 0.44; y = H * 0.32 * Math.exp(-3 * p) * Math.abs(Math.sin(3 * Math.PI * p)); }
      else if (t < 0.82) y = 0;
      else { const p = (t - 0.82) / 0.18; y = H * easeInOut(p); }
      // achatamento no primeiro impacto
      const sq = 0.2 * Math.min(1.5, I) * pico(t, 0.18, 0.003);
      const sy = 1 - sq, sxz = 1 + sq * 0.6;
      escala.set(sxz, sy, sxz);
      pos.y = y - (1 - sy) * h / 2;
      break;
    }
    default: break;
  }
  if (flutuar) {
    pos.y += 0.09 * I * Math.sin(TAU * t);
    _q.setFromEuler(_e.set(0.04 * I * Math.sin(TAU * t + 1), 0.05 * I * Math.sin(TAU * t), 0));
    quat.multiply(_q);
  }
  return { pos, quat, escala };
}
