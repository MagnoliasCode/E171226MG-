// Portada del reporte (index.html): indicadores, hallazgos clave, ficha tecnica y acceso a cada apartado.

(function () {
  APP.armazon({ titulo: 'Resumen del estudio' });
  var M = APP.obtener();
  if (!M) return;
  var fmt = APP.fmt, pct = APP.pct, esc = APP.esc, et = APP.etiqueta;
  var A = REP.todos(), R = M.registros, N = R.length;
  function b(t) { return '<b>' + t + '</b>'; }
  function lider(a) { return a.general ? a.general.opciones.filter(function (o) { return !APP.esInvalida(o.v); }).slice().sort(function (x, y) { return y.casos - x.casos; })[0] : null; }

  // ---- fechas, tipo de encuesta y composicion de la muestra
  var fechas = R.map(function (r) { return r.fecha.slice(0, 10); }).filter(Boolean).sort();
  var periodo = !fechas.length ? 'sin fecha' : fechas[0] === fechas[fechas.length - 1] ? APP.fecha(fechas[0]) : 'del ' + APP.fecha(fechas[0]) + ' al ' + APP.fecha(fechas[fechas.length - 1]);
  var tipo = ((A[0] && A[0].ap.subtitulo.match(/•\s*([^•]*ENCUESTA[^•]*)•/i)) || [])[1];
  tipo = tipo ? APP.titulo(tipo.trim()) : 'Encuesta';
  var sexo = APP.contar(R, function (r) { return r.sexo; });
  var muni = APP.contar(R, function (r) { return r.municipio; }), muniTop = APP.ordenarConteo(muni)[0];
  var edades = R.map(function (r) { return r.edad; }).filter(function (e) { return e !== null; }).sort(function (x, y) { return x - y; });
  var mediana = edades.length ? edades[Math.floor(edades.length / 2)] : null;
  var prec = APP.contar(R, function (r) { return r.precision; });
  var secciones = Object.keys(APP.contar(R, function (r) { return r.seccion; })).filter(Boolean).length;
  var serv = R.filter(function (r) { return r.servidor === 'Sí'; }).length, mil = R.filter(function (r) { return r.militancia !== 'Sin registro'; }).length, ben = R.filter(function (r) { return r.beneficiario === 'Sí'; }).length;
  var colDur = M.indice.duracion, durs = colDur === undefined ? [] : Object.keys(APP.contar(R, function (r) { return r.fila[colDur]; }));

  var html = '<div class="cabeza"><div class="eyebrow"><span class="dot"></span><span class="label label-acento">Estudio de opinión // ' + esc(tipo) + '</span></div>' +
    '<h1>/Resumen del estudio</h1><p>' + esc(APP.estudioCorto()) + ' • ' + fmt(N) + ' casos • levantamiento ' + esc(periodo) + '.</p></div>';

  // ---- KPI: casos, lider de cada pregunta y lealtad del flujo (tarjeta oscura)
  var kpis = [['Casos', fmt(N), tipo]];
  A.forEach(function (a) {
    var l = lider(a);
    if (a.general && (a.tipo === 'binaria' || a.tipo === 'escala')) {
      // Si/No y escalas: proporcion positiva
      var pos = REP.positiva(a.general.opciones);
      kpis.push([a.corto, pct(pos), a.tipo === 'binaria' ? 'Responde Sí • ' + fmt(Math.round(pos * a.general.total)) + ' casos' : 'Evaluación positiva']);
      return;
    }
    if (l) kpis.push([a.esRechazo ? 'Más rechazado' : a.corto.replace(/^preferencia\s*/i, 'Líder ').replace(/^Líder (\w)/, function (m, c) { return 'Líder ' + c.toLowerCase(); }), et(l.v), pct(l.p) + ' • ' + fmt(l.casos) + ' casos', true]);
  });
  var flujo = A.filter(function (a) { return a.flujos.length; })[0];
  if (kpis.length >= 5) { /* la fila ya tiene cinco indicadores; la ultima va en oscuro */ }
  else if (flujo) {
    var f = flujo.flujos[0], leales = f.filas.reduce(function (s, r) { return s + Math.max.apply(null, r.valores); }, 0);
    kpis.push(['Coherencia ' + f.origenNombre.toLowerCase().replace(/^preferencia\s*/, '') + ' → ' + f.destinoNombre.toLowerCase().replace(/^preferencia\s*/, ''), pct(leales / f.total, 0), 'Siguen la opción mayoritaria de su grupo']);
  } else kpis.push(['Levantamiento', fechas.length ? APP.fecha(fechas[fechas.length - 1]) : '—', 'Última llamada', true]);
  html += '<div class="kpis">' + kpis.map(function (k) {
    return '<div class="kpi"><span class="kpi-etq">' + esc(k[0]) + '</span><span class="kpi-valor' + (k[3] ? ' texto' : ' num') + '">' + esc(k[1]) + '</span><span class="kpi-sub">' + esc(k[2]) + '</span></div>';
  }).join('') + '</div>';

  // ---- hallazgos clave por apartado + muestra
  var secs = A.map(function (a) {
    var H = REP.hallazgos(a).filter(function (h) { return h.icono !== 'warning'; }).slice(0, 3);
    return '<section><h2>' + esc(a.corto) + '</h2><ul>' + H.map(function (h) { return '<li>' + h.html + '</li>'; }).join('') + '</ul></section>';
  });
  var muestra = [
    'La muestra es ' + b(pct((sexo.Hombre || 0) / N, 0)) + ' hombres y ' + b(pct((sexo.Mujer || 0) / N, 0)) + ' mujeres; ' +
      (edades.length ? 'edades de ' + b(fmt(edades[0])) + ' a ' + b(fmt(edades[edades.length - 1])) + ' años (mediana ' + fmt(mediana) + ')' : 'sin edades') + '. Los resultados no están ponderados.',
    b(pct((muni[muniTop] || 0) / N)) + ' de los casos viven en ' + esc(muniTop) + '; ' + fmt(N - (muni[muniTop] || 0)) + ' están registrados en otros municipios.',
    'Ubicación: ' + b(fmt(prec['Domicilio'] || 0)) + ' casos con domicilio; ' + b(fmt((prec['Centroide de colonia'] || 0) + (prec['Centroide de sección'] || 0))) + ' ubicados en el centroide de su colonia o sección (aparecen agrupados en el mapa).'
  ];
  if (durs.length === 1) muestra.push('La duración de la llamada es la misma en todos los casos (' + esc(durs[0]) + ' seg): parece un valor del sistema y no se usa en el análisis.');
  secs.push('<section><h2>Muestra y calidad de los datos</h2><ul>' + muestra.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></section>');

  var kv = function (k, v) { return '<div class="kv"><span>' + esc(k) + '</span><span>' + v + '</span></div>'; };
  var ficha = [
    kv('Tipo', esc(tipo)), kv('Casos', fmt(N)), kv('Levantamiento', esc(fechas.length ? (fechas[0] === fechas[fechas.length - 1] ? APP.fecha(fechas[0]) : APP.fecha(fechas[0]) + ' – ' + APP.fecha(fechas[fechas.length - 1])) : '—')),
    kv('Municipio principal', esc(muniTop) + ' · ' + pct((muni[muniTop] || 0) / N, 0)), kv('Secciones con casos', fmt(secciones)),
    kv('Hombres / mujeres', fmt(sexo.Hombre || 0) + ' / ' + fmt(sexo.Mujer || 0)),
    kv('Servidores públicos', fmt(serv) + ' · ' + pct(serv / N, 0)), kv('Con militancia registrada', fmt(mil) + ' · ' + pct(mil / N, 0)), kv('Beneficiarios', fmt(ben) + ' · ' + pct(ben / N, 0))
  ].join('');
  html += '<div class="rejilla r-2-1"><div class="tarjeta"><div class="tarjeta-cab"><h3>Hallazgos clave</h3><span class="label">Calculados con el Excel</span></div><article class="articulo">' + secs.join('') + '</article></div>' +
    '<div><div class="pod"><div class="tarjeta-cab"><h3>Ficha técnica</h3><span class="label">' + esc(APP.E.meta.archivo) + '</span></div>' + ficha +
    '<div style="display:flex;flex-direction:column;gap:8px;margin-top:20px"><a class="btn btn-acento" href="' + APP.enlaceApartado(0) + '">Ver apartados</a><a class="btn" href="mapa.html">Ver mapa interactivo</a></div></div></div></div>';

  // ---- tarjetas de los apartados
  html += '<div class="cabeza sub-cabeza"><div class="eyebrow"><span class="dot"></span><span class="label label-acento">Contenido // ' + fmt(A.length + 1) + ' apartados</span></div><h1>/Apartados del reporte</h1>' +
    '<p>Cada apartado corresponde a una hoja del Excel. El mapa usa la base de respuestas.</p></div><div class="rejilla r-3">' +
    A.map(function (a) {
      var cuerpo = a.general ? REP.barras(a.tipo === 'categorica' ? a.general.opciones.slice().sort(function (x, y) { return y.casos - x.casos; }) : a.general.opciones, { compactas: true })
        : '<p class="nota" style="margin:0">' + esc(a.flujos.map(function (f) { return f.origenNombre; }).concat(a.flujos.length ? [a.flujos[a.flujos.length - 1].destinoNombre] : []).join(' → ')) + '</p>';
      return '<a class="tarjeta apartado-tarjeta" href="' + APP.enlaceApartado(a.i) + '"><span class="label label-acento">' + ('0' + (a.i + 2)).slice(-2) + ' // ' + esc(a.ap.hoja) + '</span>' +
        '<div class="tarjeta-cab" style="margin:0"><h3>' + esc(a.corto) + '</h3></div>' + cuerpo + '<span class="ir">Ver apartado <span class="material-symbols-outlined ico-16">arrow_forward</span></span></a>';
    }).join('') +
    '<a class="tarjeta apartado-tarjeta" href="mapa.html"><span class="label label-acento">' + ('0' + (A.length + 2)).slice(-2) + ' // ' + esc(APP.E.meta.hojaBase) + '</span><div class="tarjeta-cab" style="margin:0"><h3>Mapa interactivo</h3></div>' +
    '<p class="nota" style="margin:0">' + fmt(N) + ' respuestas sobre las secciones electorales 2024 y las localidades del municipio, con filtros por pregunta y perfil.</p>' +
    '<span class="ir">Abrir mapa <span class="material-symbols-outlined ico-16">arrow_forward</span></span></a></div>';
  document.getElementById('contenido').insertAdjacentHTML('beforeend', html);
})();
