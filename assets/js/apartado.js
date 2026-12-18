// Pagina de un apartado (apartado.html?a=N): una hoja del Excel, con sus bloques, graficas y hallazgos.

(function () {
  var fmt = APP.fmt, pct = APP.pct, esc = APP.esc, et = APP.etiqueta;
  var lista = REP.todos();
  var i = Math.max(0, Math.min(lista.length - 1, (parseInt(new URLSearchParams(location.search).get('a'), 10) || 1) - 1));
  var A = lista[i];
  APP.armazon({ titulo: A ? A.corto : 'Apartado', apartado: i });
  if (!A) return;
  var cont = document.getElementById('contenido');
  var html = '<div class="cabeza"><div class="eyebrow"><span class="dot"></span><span class="label label-acento">Apartado ' + ('0' + (i + 1)).slice(-2) + ' // ' + esc(A.ap.hoja) + '</span></div>' +
    '<h1>/' + esc(A.titulo) + '</h1><p>' + esc(A.ap.subtitulo) + '</p></div>';

  // ---- KPI
  var kpis = [];
  if (A.general && (A.tipo === 'binaria' || A.tipo === 'escala')) {
    // preguntas Si/No y de escala: proporcion positiva, negativa y saldo
    var g = A.general, pos = REP.positiva(g.opciones), neg = g.opciones.filter(function (o) { return REP.esNegativa(o.v); }).reduce(function (s, o) { return s + o.p; }, 0);
    kpis.push(['Casos', fmt(g.total), 'Base del apartado']);
    if (A.tipo === 'binaria') {
      g.opciones.filter(function (o) { return !APP.esInvalida(o.v); }).forEach(function (o) { kpis.push(['Responde ' + et(o.v), pct(o.p), fmt(o.casos) + ' casos']); });
    } else {
      kpis.push(['Evaluación positiva', pct(pos), g.opciones.filter(function (o) { return REP.esPositiva(o.v); }).map(function (o) { return et(o.v); }).join(' + ')]);
      kpis.push(['Evaluación negativa', pct(neg), g.opciones.filter(function (o) { return REP.esNegativa(o.v); }).map(function (o) { return et(o.v); }).join(' + ')]);
      var moda = g.opciones.slice().sort(function (x, y) { return y.casos - x.casos; })[0];
      kpis.push(['Respuesta más frecuente', pct(moda.p), et(moda.v) + ' • ' + fmt(moda.casos) + ' casos']);
    }
    kpis.push([A.tipo === 'binaria' ? 'Diferencia Sí − No' : 'Saldo neto', (pos - neg >= 0 ? '+' : '−') + APP.fmt(Math.abs(pos - neg) * 100, 1) + ' pts', pos >= neg ? (A.tipo === 'binaria' ? 'Predomina el Sí' : 'Predomina la evaluación positiva') : (A.tipo === 'binaria' ? 'Predomina el No' : 'Predomina la evaluación negativa')]);
  } else if (A.general) {
    var ops = A.general.opciones.filter(function (o) { return !APP.esInvalida(o.v); }).slice().sort(function (x, y) { return y.casos - x.casos; });
    kpis.push(['Casos', fmt(A.general.total), 'Base del apartado']);
    ops.slice(0, 3).forEach(function (o, k) { kpis.push([(k === 0 ? (A.esRechazo ? 'Más rechazado' : 'Primer lugar') : ('0' + (k + 1)).slice(-2) + ' lugar'), pct(o.p), et(o.v) + ' • ' + fmt(o.casos) + ' casos']); });
    if (ops[1]) kpis.push([A.esRechazo ? 'Diferencia de rechazo' : 'Ventaja', APP.fmt((ops[0].p - ops[1].p) * 100, 1) + ' pts', et(ops[0].v) + ' sobre ' + et(ops[1].v)]);
  } else if (A.flujos.length) {
    // un indicador por tramo: la relacion mas fuerte (la fila que mas se concentra en un destino)
    kpis.push(['Casos', fmt(A.flujos[0].total), A.flujos.length + ' tramos encadenados']);
    A.flujos.forEach(function (f, k) {
      var mejor = null;
      f.filas.filter(function (r) { return r.total >= REP.BASE_MIN && !APP.esInvalida(r.v); }).forEach(function (r) {
        var j = r.valores.indexOf(Math.max.apply(null, r.valores)), p = r.valores[j] / r.total;
        if (!mejor || p > mejor.p) mejor = { p: p, txt: et(r.v) + ' → ' + et(f.destinos[j]) + ' (' + fmt(r.valores[j]) + ' de ' + fmt(r.total) + ')' };
      });
      if (mejor) kpis.push(['Tramo ' + ('0' + (k + 1)).slice(-2) + ' • relación más fuerte', pct(mejor.p, 0), mejor.txt]);
    });
    // si el ultimo tramo va de una escala a Si/No: coherencia entre ambas (tarjeta oscura)
    var u = A.flujos[A.flujos.length - 1], jSi = u.destinos.map(APP.norm).indexOf('si');
    if (jSi !== -1 && REP.tipoOpciones(u.filas.map(function (r) { return r.v; })) === 'escala') {
      var coh = u.filas.reduce(function (s, r) { return s + (REP.esPositiva(r.v) ? r.valores[jSi] : REP.esNegativa(r.v) ? r.total - r.valores[jSi] : 0); }, 0);
      kpis.push(['Coherencia ' + u.origenNombre.toLowerCase().replace(/ del? .*$/, '') + ' → ' + u.destinoNombre.toLowerCase().replace(/ del? .*$/, ''), pct(coh / u.total, 0), 'Positiva con Sí, negativa con No']);
    }
  }
  html += '<div class="kpis">' + kpis.map(function (k) {
    return '<div class="kpi"><span class="kpi-etq">' + esc(k[0]) + '</span><span class="kpi-valor num">' + esc(k[1]) + '</span><span class="kpi-sub">' + esc(k[2]) + '</span></div>';
  }).join('') + '</div>';

  // ---- resultado general / flujo + hallazgos
  var H = REP.listaHallazgos(REP.hallazgos(A));
  if (A.general) {
    html += '<div class="rejilla r-2-1"><div class="tarjeta"><div class="tarjeta-cab"><h3>' + esc(A.general.titulo) + '</h3><span class="label">N = ' + fmt(A.general.total) + '</span></div>' +
      REP.barras(A.general.opciones) + '<p class="nota">Porcentaje sobre el total de casos del apartado.</p>' +
      (A.pregunta ? '<p style="margin:18px 0 0"><a class="btn btn-sm" href="mapa.html?colorear=' + encodeURIComponent(A.pregunta) + '"><span class="material-symbols-outlined ico-16">radar</span>Ver en el mapa</a></p>' : '') +
      '</div><div class="tarjeta"><div class="tarjeta-cab"><h3>Hallazgos</h3><span class="label">Calculados</span></div>' + H + '</div></div>';
  }
  if (A.flujos.length) {
    html += '<div class="tarjeta"><div class="tarjeta-cab"><h3>' + esc(A.flujos.map(function (f) { return f.origenNombre; }).concat([A.flujos[A.flujos.length - 1].destinoNombre]).join(' → ')) + '</h3><span class="label">N = ' + fmt(A.flujos[0].total) + '</span></div>' +
      REP.aluvial(A.flujos) + '</div>';
    if (!A.general) html += '<div class="tarjeta" style="margin-top:24px"><div class="tarjeta-cab"><h3>Hallazgos</h3><span class="label">Calculados</span></div>' + H + '</div>';
    html += '<div class="cabeza sub-cabeza"><div class="eyebrow"><span class="dot"></span><span class="label label-acento">Tablas de flujo</span></div><h1>/Tramos</h1></div><div class="rejilla r-2">' +
      A.flujos.map(function (f) { return '<div class="tarjeta"><div class="tarjeta-cab"><h3>' + esc(f.titulo) + '</h3></div>' + REP.matriz(f) + '</div>'; }).join('') + '</div>';
  }

  // ---- cruces por segmento
  if (A.cruces.length) {
    html += '<div class="cabeza sub-cabeza"><div class="eyebrow"><span class="dot"></span><span class="label label-acento">Segmentos</span></div><h1>/Por segmento</h1>' +
      '<p>Distribución de cada segmento (100 % por barra). Las bases menores a ' + REP.BASE_MIN + ' casos se marcan en óxido.</p></div><div class="rejilla r-2">' +
      A.cruces.map(function (c) { return '<div class="tarjeta"><div class="tarjeta-cab"><h3>' + esc(c.titulo) + '</h3></div>' + REP.apiladas(c) + '</div>'; }).join('') + '</div>';
  }
  if (A.ap.notas.length) html += A.ap.notas.filter(function (n) { return !/imagen/i.test(n); }).map(function (n) { return '<p class="nota nota-italica">' + esc(n) + '</p>'; }).join('');

  // ---- navegacion entre apartados
  html += '<div style="display:flex;justify-content:space-between;gap:12px;margin-top:40px;flex-wrap:wrap">' +
    (i > 0 ? '<a class="btn btn-sec" href="' + APP.enlaceApartado(i - 1) + '"><span class="material-symbols-outlined ico-16">arrow_back</span>' + esc(lista[i - 1].corto) + '</a>' : '<a class="btn btn-sec" href="index.html"><span class="material-symbols-outlined ico-16">arrow_back</span>Resumen</a>') +
    (i < lista.length - 1 ? '<a class="btn" href="' + APP.enlaceApartado(i + 1) + '">' + esc(lista[i + 1].corto) + '<span class="material-symbols-outlined ico-16">arrow_forward</span></a>' : '<a class="btn" href="mapa.html">Mapa interactivo<span class="material-symbols-outlined ico-16">arrow_forward</span></a>') + '</div>';
  cont.insertAdjacentHTML('beforeend', html);
  REP.activarAluvial(cont);
})();
