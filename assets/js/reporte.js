// Lectura de los apartados del Excel (bloques de cada hoja), graficas y hallazgos calculados.
// Lo usan la portada (resumen.js) y la pagina de cada apartado (apartado.js).

var REP = (function () {
  var fmt = APP.fmt, pct = APP.pct, esc = APP.esc, et = APP.etiqueta;
  var BASE_MIN = 30;   // por debajo de esta base, un segmento se marca como "base pequeña"

  // ---------------------------------------------------------------- interpretar bloques
  // general: OPCIÓN | CASOS | %      cruce: OPCIÓN | segmento... (+ fila BASE (N))      flujo: CASOS | destino... | TOTAL
  function bloque(b) {
    var cab = b.cabecera.map(String), n0 = APP.norm(cab[0]);
    var esTotal = function (x) { return /^total$/i.test(String(x).trim()); };
    var esMeta = function (x) { return /^edad\s*m[ií]n|^edad\s*m[aá]x/i.test(String(x)); };
    var esBase = function (x) { return /^base/i.test(String(x).trim()); };
    if (cab.length >= 3 && APP.norm(cab[1]) === 'casos' && cab[2].trim() === '%') {
      var tot = b.filas.filter(function (f) { return esTotal(f[0]); })[0];
      var ops = b.filas.filter(function (f) { return !esTotal(f[0]) && f[0] !== ''; }).map(function (f) { return { v: String(f[0]), casos: +f[1] || 0, p: +f[2] || 0 }; });
      return { tipo: 'general', titulo: b.titulo, opciones: ops, total: tot ? +tot[1] : ops.reduce(function (s, o) { return s + o.casos; }, 0) };
    }
    if (n0 === 'casos' && esTotal(cab[cab.length - 1])) {
      var destinos = cab.slice(1, -1);
      var filas = b.filas.filter(function (f) { return !esTotal(f[0]) && f[0] !== ''; }).map(function (f) {
        return { v: String(f[0]), valores: destinos.map(function (d, j) { return +f[j + 1] || 0; }), total: +f[cab.length - 1] || 0 };
      });
      var partes = b.titulo.split(/\/\/|→/).map(function (s) { return s.trim(); }).filter(Boolean);
      return { tipo: 'flujo', titulo: b.titulo, destinos: destinos, filas: filas, origenNombre: partes[partes.length - 2] || 'Origen', destinoNombre: partes[partes.length - 1] || 'Destino',
        total: filas.reduce(function (s, f) { return s + f.total; }, 0) };
    }
    var segs = cab.slice(1), base = b.filas.filter(function (f) { return esBase(f[0]); })[0];
    return {
      tipo: 'cruce', titulo: b.titulo, segmentos: segs,
      bases: segs.map(function (s, j) { return base ? +base[j + 1] || 0 : null; }),
      opciones: b.filas.filter(function (f) { return !esBase(f[0]) && !esMeta(f[0]) && !esTotal(f[0]) && f[0] !== ''; })
        .map(function (f) { return { v: String(f[0]), valores: segs.map(function (s, j) { return +f[j + 1] || 0; }) }; })
    };
  }
  function analizar(ap, i) {
    var bloques = ap.bloques.map(bloque);
    return {
      i: i, ap: ap, titulo: ap.titulo, corto: ap.titulo.replace(/^\d+\.?\s*/, '').replace(/\s*\/\/.*$/, ''),
      esRechazo: /rechazo/i.test(ap.titulo), pregunta: ap.pregunta, tipo: tipoPregunta(bloques),
      general: bloques.filter(function (b) { return b.tipo === 'general'; })[0] || null,
      cruces: bloques.filter(function (b) { return b.tipo === 'cruce'; }),
      flujos: bloques.filter(function (b) { return b.tipo === 'flujo'; }),
      n: (ap.subtitulo.match(/N\s*=\s*([\d,]+)/i) || [])[1]
    };
  }
  // tipo de pregunta segun sus opciones: binaria (Si/No), escala (buena/mala...) o categorica (partidos, candidatos)
  function esPositiva(v) { v = APP.norm(v); return v === 'si' || (/buen|excelente/.test(v) && !/mal/.test(v)); }
  function esNegativa(v) { v = APP.norm(v); return v === 'no' || /mal|pesim/.test(v); }
  function tipoOpciones(vals) {
    vals = vals.filter(function (v) { return !APP.esInvalida(v); }).map(APP.norm);
    if (vals.length && vals.every(function (v) { return v === 'si' || v === 'no'; })) return 'binaria';
    if (vals.length > 2 && vals.every(function (v) { return /buen|mal|regular|excelente|pesim/.test(v); })) return 'escala';
    return 'categorica';
  }
  function tipoPregunta(bloques) {
    var g = bloques.filter(function (b) { return b.tipo === 'general'; })[0];
    return g ? tipoOpciones(g.opciones.map(function (o) { return o.v; })) : 'flujo';
  }
  function todos() { return (APP.E ? APP.E.apartados : []).map(analizar); }
  // etiqueta de un segmento: partidos en mayusculas, el resto en tipo titulo (SÍ -> Sí, SIN REGISTRO -> Sin registro)
  function segEtq(s) {
    s = String(s);
    if (APP.COLOR_PARTIDO[s.toUpperCase()]) return s.toUpperCase();
    return APP.titulo(s).replace(/^Si$/, 'Sí').replace(/^Sin Registro$/, 'Sin registro');
  }
  function nombreCruce(t) { return String(t).replace(/^por\s+/i, '').toLowerCase(); }

  // ---------------------------------------------------------------- graficas
  function barras(ops, opciones) {
    opciones = opciones || {};
    var max = Math.max.apply(null, ops.map(function (o) { return o.p; }).concat([0.0001]));
    return '<div class="barras' + (opciones.compactas ? ' barras-compactas' : '') + '">' + ops.map(function (o) {
      return '<div class="barra"><span class="barra-etq"><span class="muestra" style="background:' + APP.color(o.v) + '"></span><span title="' + esc(o.v) + '">' + esc(et(o.v)) + '</span></span>' +
        '<span class="barra-pista"><span class="barra-relleno" style="width:' + (o.p / max * 100) + '%;background:' + APP.color(o.v) + '"></span></span>' +
        '<span class="barra-valor">' + pct(o.p) + (opciones.compactas ? '' : '<small>' + fmt(o.casos) + ' casos</small>') + '</span></div>';
    }).join('') + '</div>';
  }
  function leyenda(vals) { return '<div class="leyenda">' + vals.map(function (v) { return '<span><span class="muestra" style="background:' + APP.color(v) + '"></span>' + esc(et(v)) + '</span>'; }).join('') + '</div>'; }
  function apiladas(c) {
    var html = '<div class="apiladas">' + c.segmentos.map(function (s, j) {
      var base = c.bases[j], suma = c.opciones.reduce(function (t, o) { return t + o.valores[j]; }, 0) || 1;
      return '<div class="apilada"><span class="apilada-etq">' + esc(segEtq(s)) + (base !== null ? '<small' + (base < BASE_MIN ? ' class="aviso" title="Base pequeña: interprete con cautela"' : '') + '>n = ' + fmt(base) + (base < BASE_MIN ? ' • base pequeña' : '') + '</small>' : '') + '</span>' +
        '<span class="apilada-pista">' + c.opciones.map(function (o) {
          var p = o.valores[j] / suma, f = APP.color(o.v);
          return p > 0 ? '<span style="width:' + (p * 100) + '%;background:' + f + ';color:' + APP.textoSobre(f) + '" title="' + esc(et(o.v)) + ': ' + pct(o.valores[j]) + '">' + (p >= 0.09 ? pct(o.valores[j], 0) : '') + '</span>' : '';
        }).join('') + '</span></div>';
    }).join('') + '</div>' + leyenda(c.opciones.map(function (o) { return o.v; }));
    // tabla con los porcentajes exactos; se resalta el maximo de cada segmento
    html += '<details class="nota"><summary>Ver tabla</summary><div class="scroll-x" style="margin-top:10px"><table class="tabla"><thead><tr><th>Opción</th>' +
      c.segmentos.map(function (s) { return '<th class="n">' + esc(segEtq(s)) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      c.opciones.map(function (o) {
        return '<tr><td>' + APP.chip(o.v) + '</td>' + o.valores.map(function (x, j) {
          var max = Math.max.apply(null, c.opciones.map(function (q) { return q.valores[j]; }));
          return '<td class="n' + (x === max && x > 0 ? ' destaca' : '') + '">' + pct(x) + '</td>';
        }).join('') + '</tr>';
      }).join('') + (c.bases[0] !== null ? '<tr class="total"><td>Base (n)</td>' + c.bases.map(function (b) { return '<td class="n">' + fmt(b) + '</td>'; }).join('') + '</tr>' : '') +
      '</tbody></table></div></details>';
    return html;
  }
  // Matriz de flujo: casos y % de cada fila; el sombreado es la proporcion de la fila
  function matriz(f) {
    return '<div class="scroll-x"><table class="tabla matriz"><thead><tr><th>' + esc(f.origenNombre) + ' ↓ / ' + esc(f.destinoNombre) + ' →</th>' +
      f.destinos.map(function (d) { return '<th class="n">' + esc(et(d)) + '</th>'; }).join('') + '<th class="n">Total</th></tr></thead><tbody>' +
      f.filas.map(function (r) {
        return '<tr><td>' + APP.chip(r.v) + '</td>' + r.valores.map(function (x) {
          var p = r.total ? x / r.total : 0;
          return '<td style="background:' + (x ? 'rgba(168,57,17,' + (0.06 + 0.7 * p).toFixed(2) + ')' : 'transparent') + ';color:' + (p > 0.55 ? '#fff' : 'inherit') + '">' +
            (x ? '<b>' + fmt(x) + '</b><br><small>' + pct(p, 0) + '</small>' : '<span style="color:var(--vw-carbon-300)">0</span>') + '</td>';
        }).join('') + '<td><b>' + fmt(r.total) + '</b></td></tr>';
      }).join('') + '</tbody></table></div><p class="nota">Casos y porcentaje de cada fila (' + esc(f.origenNombre.toLowerCase()) + '). El sombreado es más oscuro donde se concentra la fila.</p>';
  }
  // Diagrama aluvial: encadena los tramos (los destinos de un tramo son los origenes del siguiente)
  function aluvial(flujos) {
    if (!flujos.length) return '';
    var columnas = [{ titulo: flujos[0].origenNombre, nodos: flujos[0].filas.map(function (r) { return { v: r.v, n: r.total }; }) }];
    flujos.forEach(function (f) {
      var tot = f.destinos.map(function (d, j) { return f.filas.reduce(function (s, r) { return s + r.valores[j]; }, 0); });
      columnas.push({ titulo: f.destinoNombre, nodos: f.destinos.map(function (d, j) { return { v: d, n: tot[j] }; }) });
    });
    // se conserva el orden del Excel (las escalas Muy buena → Muy mala quedan en su orden natural)
    columnas.forEach(function (c) { c.nodos = c.nodos.filter(function (x) { return x.n > 0; }); });
    var W = 1000, H = 470, top = 34, gap = 14, ancho = 16, margen = 170, pie = 26;
    var N = Math.max.apply(null, columnas.map(function (c) { return c.nodos.reduce(function (s, x) { return s + x.n; }, 0); }));
    var esc_ = Math.min.apply(null, columnas.map(function (c) { return (H - top - gap * (c.nodos.length - 1)) / N; }));
    var xs = columnas.map(function (c, k) { return margen + k * (W - 2 * margen) / (columnas.length - 1); });
    columnas.forEach(function (c, k) {
      var y = top;
      c.nodos.forEach(function (nd) { nd.y = y; nd.h = nd.n * esc_; nd.x = xs[k]; nd.salida = y; nd.entrada = y; y += nd.h + gap; });
    });
    var bandas = '', nodos = '', etiquetas = '';
    flujos.forEach(function (f, k) {
      var A = columnas[k], B = columnas[k + 1];
      A.nodos.forEach(function (a) {
        var fila = f.filas.filter(function (r) { return r.v === a.v; })[0];
        if (!fila) return;
        B.nodos.forEach(function (b) {
          var x = fila.valores[f.destinos.indexOf(b.v)] || 0;
          if (!x) return;
          var h = x * esc_, x0 = a.x + ancho, x1 = b.x, m = (x0 + x1) / 2;
          var y0 = a.salida, y1 = b.entrada;
          a.salida += h; b.entrada += h;
          bandas += '<path class="banda" data-a="' + k + '|' + esc(a.v) + '" data-b="' + (k + 1) + '|' + esc(b.v) + '" fill="' + APP.color(a.v) + '" fill-opacity=".45" d="M' + x0 + ',' + y0 +
            'C' + m + ',' + y0 + ' ' + m + ',' + y1 + ' ' + x1 + ',' + y1 + 'L' + x1 + ',' + (y1 + h) + 'C' + m + ',' + (y1 + h) + ' ' + m + ',' + (y0 + h) + ' ' + x0 + ',' + (y0 + h) + 'Z">' +
            '<title>' + esc(et(a.v)) + ' → ' + esc(et(b.v)) + ': ' + fmt(x) + ' casos (' + pct(x / fila.total, 0) + ' de ' + esc(et(a.v)) + ')</title></path>';
        });
      });
    });
    columnas.forEach(function (c, k) {
      var ultima = k === columnas.length - 1;
      etiquetas += '<text class="col-etq" x="' + (c.nodos[0] ? xs[k] + ancho / 2 : 0) + '" y="16" text-anchor="middle">' + esc(c.titulo.toUpperCase()) + '</text>';
      c.nodos.forEach(function (nd) {
        nodos += '<rect class="nodo" data-n="' + k + '|' + esc(nd.v) + '" x="' + nd.x + '" y="' + nd.y + '" width="' + ancho + '" height="' + Math.max(1, nd.h) + '" rx="4" fill="' + APP.color(nd.v) + '"><title>' + esc(et(nd.v)) + ': ' + fmt(nd.n) + '</title></rect>';
        var tx = ultima ? nd.x + ancho + 8 : k === 0 ? nd.x - 8 : nd.x + ancho + 8, anc = k === 0 ? 'end' : 'start', cy = nd.y + nd.h / 2;
        etiquetas += '<text class="nodo-etq" x="' + tx + '" y="' + (cy - 1) + '" text-anchor="' + anc + '">' + esc(et(nd.v)) + '</text>' +
          '<text class="nodo-n" x="' + tx + '" y="' + (cy + 13) + '" text-anchor="' + anc + '">' + fmt(nd.n) + ' • ' + pct(nd.n / N, 0) + '</text>';
      });
    });
    return '<div class="aluvial"><svg viewBox="0 0 ' + W + ' ' + (H + pie) + '" role="img" aria-label="Diagrama aluvial">' + bandas + nodos + etiquetas + '</svg></div>' +
      '<p class="nota">Ancho de cada banda = casos que pasan de un valor al siguiente. Pase el cursor por una barra para resaltar sus flujos.</p>';
  }
  // resaltar las bandas de un nodo al pasar el cursor
  function activarAluvial(cont) {
    var svg = cont.querySelector('.aluvial svg');
    if (!svg) return;
    svg.addEventListener('mouseover', function (e) {
      var r = e.target.closest('rect.nodo');
      if (!r) return;
      var k = r.getAttribute('data-n');
      svg.classList.add('foco');
      svg.querySelectorAll('path.banda').forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-a') === k || p.getAttribute('data-b') === k); });
    });
    svg.addEventListener('mouseout', function (e) { if (e.target.closest('rect.nodo')) svg.classList.remove('foco'); });
  }

  // ---------------------------------------------------------------- hallazgos
  function b(t) { return '<b>' + t + '</b>'; }
  function validas(ops) { return ops.filter(function (o) { return !APP.esInvalida(o.v); }); }
  function hallazgos(A) {
    var H = [];
    if (A.general && (A.tipo === 'binaria' || A.tipo === 'escala')) H = hallazgosPolares(A);
    else if (A.general) {
      var ops = validas(A.general.opciones).slice().sort(function (x, y) { return y.casos - x.casos; });
      var l = ops[0], s = ops[1], ult = ops[ops.length - 1];
      if (l) H.push({ icono: A.esRechazo ? 'block' : 'trophy', html: b(esc(et(l.v))) + (A.esRechazo ? ' es la opción más rechazada: ' : ' encabeza con ') + b(pct(l.p)) + ' (' + fmt(l.casos) + ' casos)' +
        (s ? ', ' + b(APP.pp(l.p - s.p)) + ' sobre ' + esc(et(s.v)) + ' (' + pct(s.p) + ').' : '.') });
      if (ult && ops.length > 2) H.push({ icono: A.esRechazo ? 'thumb_up' : 'trending_down', html: (A.esRechazo ? 'La opción con menor rechazo es ' : 'En último lugar queda ') + b(esc(et(ult.v))) + ' con ' + b(pct(ult.p)) + '.' });
      var inv = A.general.opciones.filter(function (o) { return APP.esInvalida(o.v); });
      if (inv.length) H.push({ icono: 'error', html: b(fmt(inv.reduce(function (t, o) { return t + o.casos; }, 0))) + ' respuestas inválidas (' + esc(inv.map(function (o) { return o.v; }).join(', ')) + ').' });
      var lider = l ? l.v : null;
      // segmentos con base suficiente donde gana otra opcion
      var otros = [];
      A.cruces.forEach(function (c) {
        c.segmentos.forEach(function (sg, j) {
          if (c.bases[j] !== null && c.bases[j] < BASE_MIN) return;
          var top = validas(c.opciones).slice().sort(function (x, y) { return y.valores[j] - x.valores[j]; })[0];
          if (top && top.v !== lider && top.valores[j] > 0) otros.push(esc(nombreCruce(c.titulo)) + ' ' + b(esc(segEtq(sg))) + ': ' + esc(et(top.v)) + ' ' + pct(top.valores[j]));
        });
      });
      if (otros.length) H.push({ icono: 'swap_horiz', html: b(fmt(otros.length)) + ' segmentos donde ' + (A.esRechazo ? 'el más rechazado no es ' : 'no gana ') + esc(et(lider)) + ': ' + otros.slice(0, 4).join(' · ') + (otros.length > 4 ? ' y ' + fmt(otros.length - 4) + ' más' : '') + '.' });
      // mayores brechas entre segmentos (con base suficiente)
      var brechas = [];
      A.cruces.forEach(function (c) {
        validas(c.opciones).forEach(function (o) {
          var idx = c.segmentos.map(function (s, j) { return j; }).filter(function (j) { return c.bases[j] === null || c.bases[j] >= BASE_MIN; });
          if (idx.length < 2) return;
          var mx = idx.reduce(function (a, j) { return o.valores[j] > o.valores[a] ? j : a; }, idx[0]), mn = idx.reduce(function (a, j) { return o.valores[j] < o.valores[a] ? j : a; }, idx[0]);
          brechas.push({ d: o.valores[mx] - o.valores[mn], html: esc(et(o.v)) + ' va de ' + b(pct(o.valores[mn])) + ' (' + esc(segEtq(c.segmentos[mn])) + ') a ' + b(pct(o.valores[mx])) + ' (' + esc(segEtq(c.segmentos[mx])) + ') ' + esc(nombreCruce(c.titulo)) });
        });
      });
      brechas.sort(function (x, y) { return y.d - x.d; }).slice(0, 2).forEach(function (x) { H.push({ icono: 'compare_arrows', html: 'Brecha de ' + b(APP.pp(x.d)) + ': ' + x.html + '.' }); });
      var pequenas = [];
      A.cruces.forEach(function (c) { c.segmentos.forEach(function (sg, j) { if (c.bases[j] !== null && c.bases[j] < BASE_MIN) pequenas.push(esc(segEtq(sg)) + ' (n = ' + fmt(c.bases[j]) + ')'); }); });
      if (pequenas.length) H.push({ icono: 'warning', html: 'Bases pequeñas, a leer con cautela: ' + pequenas.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ') + '.' });
    }
    A.flujos.forEach(function (f) {
      var tO = tipoOpciones(f.filas.map(function (r) { return r.v; })), tD = tipoOpciones(f.destinos);
      var filas = f.filas.filter(function (r) { return r.total && !APP.esInvalida(r.v); });
      var html;
      if (tD === 'binaria' && tO !== 'binaria') {
        // destino Si/No: que grupo dice mas y menos "Si"; si el origen es una escala, coherencia entre ambas
        var jSi = f.destinos.map(APP.norm).indexOf('si');
        var orden = filas.slice().sort(function (x, y) { return y.valores[jSi] / y.total - x.valores[jSi] / x.total; });
        var alto = orden[0], bajo = orden[orden.length - 1];
        html = esc(APP.titulo(f.origenNombre)) + ' → ' + esc(APP.titulo(f.destinoNombre)) + ': responde Sí ' + b(pct(alto.valores[jSi] / alto.total, 0)) + ' de ' + b(esc(et(alto.v))) +
          ' y solo ' + b(pct(bajo.valores[jSi] / bajo.total, 0)) + ' de ' + b(esc(et(bajo.v))) + '.';
        if (tO === 'escala') {
          var coh = filas.reduce(function (s, r) { return s + (esPositiva(r.v) ? r.valores[jSi] : esNegativa(r.v) ? r.total - r.valores[jSi] : 0); }, 0);
          html += ' ' + b(pct(coh / f.total, 0)) + ' responde de forma coherente (evaluación positiva con Sí, negativa con No).';
        }
      } else {
        html = esc(APP.titulo(f.origenNombre)) + ' → ' + esc(APP.titulo(f.destinoNombre)) + ': ' + filas.map(function (r) {
          var j = r.valores.indexOf(Math.max.apply(null, r.valores));
          return 'de ' + b(esc(et(r.v))) + ', ' + b(pct(r.valores[j] / r.total, 0)) + ' → ' + esc(et(f.destinos[j]));
        }).join('; ') + '.';
      }
      H.push({ icono: 'conversion_path', html: html });
    });
    return H;
  }
  // Hallazgos de preguntas Si/No y de escala: proporcion positiva y en que segmentos sube o baja
  function positiva(opciones, j) { return opciones.filter(function (o) { return esPositiva(o.v); }).reduce(function (s, o) { return s + (j === undefined ? o.p : o.valores[j]); }, 0); }
  function hallazgosPolares(A) {
    var H = [], g = A.general, ops = g.opciones, pos = positiva(ops), neg = ops.filter(function (o) { return esNegativa(o.v); }).reduce(function (s, o) { return s + o.p; }, 0);
    var nombrePos = A.tipo === 'binaria' ? 'Sí' : 'positiva', nombreNeg = A.tipo === 'binaria' ? 'No' : 'negativa';
    if (A.tipo === 'binaria') H.push({ icono: pos >= neg ? 'check_circle' : 'cancel', html: b(pct(pos)) + ' responde ' + b('Sí') + ' (' + fmt(Math.round(pos * g.total)) + ' casos) y ' + b(pct(neg)) + ' responde No: ' + (pos >= neg ? 'ventaja del Sí de ' : 'ventaja del No de ') + b(APP.pp(pos - neg)) + '.' });
    else {
      var moda = ops.slice().sort(function (x, y) { return y.casos - x.casos; })[0];
      H.push({ icono: pos >= neg ? 'trending_up' : 'trending_down', html: 'Evaluación positiva (' + esc(ops.filter(function (o) { return esPositiva(o.v); }).map(function (o) { return et(o.v); }).join(' + ')) + '): ' + b(pct(pos)) +
        '; negativa (' + esc(ops.filter(function (o) { return esNegativa(o.v); }).map(function (o) { return et(o.v); }).join(' + ')) + '): ' + b(pct(neg)) + '. Saldo neto ' + b((pos - neg >= 0 ? '+' : '−') + APP.fmt(Math.abs(pos - neg) * 100, 1) + ' pts') + '.' });
      H.push({ icono: 'bar_chart', html: 'La respuesta más frecuente es ' + b(esc(et(moda.v))) + ' con ' + b(pct(moda.p)) + ' (' + fmt(moda.casos) + ' casos).' });
    }
    // proporcion positiva por segmento (bases suficientes)
    var segs = [];
    A.cruces.forEach(function (c) {
      c.segmentos.forEach(function (s, j) {
        if (c.bases[j] !== null && c.bases[j] < BASE_MIN) return;
        segs.push({ cruce: nombreCruce(c.titulo), s: segEtq(s), p: positiva(c.opciones, j), n: c.bases[j] });
      });
    });
    if (segs.length > 1) {
      segs.sort(function (x, y) { return y.p - x.p; });
      var al = segs[0], ba = segs[segs.length - 1];
      H.push({ icono: 'compare_arrows', html: 'Proporción ' + nombrePos + ' más alta en ' + esc(al.cruce) + ' ' + b('[' + esc(al.s) + ']') + ': ' + b(pct(al.p)) + '; más baja en ' + esc(ba.cruce) + ' ' + b('[' + esc(ba.s) + ']') + ': ' + b(pct(ba.p)) + '. Diferencia de ' + b(APP.pp(al.p - ba.p)) + '.' });
      var contrarios = segs.filter(function (x) { return (x.p > 0.5) !== (pos > 0.5); });
      if (contrarios.length) H.push({ icono: 'swap_horiz', html: b(fmt(contrarios.length)) + ' segmentos con mayoría ' + (pos > 0.5 ? nombreNeg : nombrePos) + ', al revés del total: ' +
        contrarios.slice(0, 4).map(function (x) { return esc(x.cruce) + ' ' + b('[' + esc(x.s) + ']') + ' ' + pct(x.p) + ' ' + nombrePos; }).join(' · ') + (contrarios.length > 4 ? ' y ' + fmt(contrarios.length - 4) + ' más' : '') + '.' });
    }
    var pequenas = [];
    A.cruces.forEach(function (c) { c.segmentos.forEach(function (sg, j) { if (c.bases[j] !== null && c.bases[j] < BASE_MIN) pequenas.push(esc(segEtq(sg)) + ' (n = ' + fmt(c.bases[j]) + ')'); }); });
    if (pequenas.length) H.push({ icono: 'warning', html: 'Bases pequeñas, a leer con cautela: ' + pequenas.filter(function (x, i, a) { return a.indexOf(x) === i; }).join(', ') + '.' });
    return H;
  }
  function listaHallazgos(H) {
    return '<ul class="hallazgos">' + H.map(function (h) { return '<li><span class="material-symbols-outlined">' + h.icono + '</span><span>' + h.html + '</span></li>'; }).join('') + '</ul>';
  }

  return { analizar: analizar, esPositiva: esPositiva, esNegativa: esNegativa, positiva: positiva, tipoOpciones: tipoOpciones, todos: todos, barras: barras, apiladas: apiladas, matriz: matriz, aluvial: aluvial, activarAluvial: activarAluvial,
    hallazgos: hallazgos, listaHallazgos: listaHallazgos, leyenda: leyenda, segEtq: segEtq, BASE_MIN: BASE_MIN };
})();
