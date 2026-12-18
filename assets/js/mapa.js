// Mapa interactivo (mapa.html): respuestas de la base "Respuestas" (un punto por caso), secciones electorales 2024
// (resGuerrero, simbologia bivariada PAN vs MORENA) y localidades (locGuerrero), con filtros, tabla y resumen.

(function () {
  APP.armazon({ titulo: 'Mapa interactivo' });
  var M = APP.obtener();
  if (!M) return;
  var C = APP.C, fmt = APP.fmt, pct = APP.pct, esc = APP.esc, et = APP.etiqueta;
  var param = new URLSearchParams(location.search);

  // ---------------------------------------------------------------- definiciones: color y filtros
  var RAMPA_EDAD = ['#cee6f4', '#8aa1ae', '#4b616d', '#223843', '#0b232d', '#061e28'];
  function corto(t) { return String(t).replace(/^\d+\.?\s*/, ''); }
  // orden de las opciones de cada pregunta: el de su tabla de resultado general en el Excel (p. ej. Muy buena → Muy mala)
  function ordenExcel(col) {
    var ap = APP.E.apartados.filter(function (a) { return a.pregunta === col; })[0], g = ap && REP.analizar(ap, 0).general;
    return g ? g.opciones.map(function (o) { return o.v; }) : undefined;
  }
  var COLOREAR = M.preguntas.map(function (p) {
    return { id: p.col, etq: corto(p.col), f: function (r) { return r.resp[p.col]; }, color: APP.color, orden: ordenExcel(p.col) };
  }).concat([
    { id: 'sexo', etq: 'Sexo', f: function (r) { return r.sexo; }, color: function (v) { return v === 'Mujer' ? C.oxido : v === 'Hombre' ? C.tinta : C.gris; }, orden: ['Hombre', 'Mujer'] },
    { id: 'edad', etq: 'Rango de edad', f: function (r) { return r.rangoEdad; }, color: function (v) { var i = M.edades.map(function (e) { return e.etiqueta; }).indexOf(v); return i === -1 ? C.gris : RAMPA_EDAD[i % RAMPA_EDAD.length]; }, orden: M.edades.map(function (e) { return e.etiqueta; }) },
    { id: 'militancia', etq: 'Militancia partidista', f: function (r) { return r.militancia; }, color: APP.color },
    { id: 'servidor', etq: 'Servidor público', f: function (r) { return r.servidor; }, color: function (v) { return v === 'Sí' ? C.oxido : C.tinta400; }, orden: ['Sí', 'No'] },
    { id: 'beneficiario', etq: 'Beneficiario de programas', f: function (r) { return r.beneficiario; }, color: function (v) { return v === 'Sí' ? C.oxido : C.tinta400; }, orden: ['Sí', 'No'] },
    { id: 'precision', etq: 'Precisión de la ubicación', f: function (r) { return r.precision; }, color: function (v) { return v === 'Domicilio' ? C.tinta : v === 'Centroide de colonia' ? C.ambar : v === 'Centroide de sección' ? C.naranja : C.gris; }, orden: ['Domicilio', 'Centroide de colonia', 'Centroide de sección'] }
  ]);
  var FILTROS = M.preguntas.map(function (p) { return { id: p.col, etq: corto(p.col), f: function (r) { return r.resp[p.col]; }, orden: ordenExcel(p.col) }; }).concat([
    { id: 'sexo', etq: 'Sexo', f: function (r) { return r.sexo; } },
    { id: 'edad', etq: 'Rango de edad', f: function (r) { return r.rangoEdad; }, orden: M.edades.map(function (e) { return e.etiqueta; }) },
    { id: 'servidor', etq: 'Servidor público', f: function (r) { return r.servidor; }, orden: ['Sí', 'No'] },
    { id: 'dependencia', etq: 'Dependencia (servidor público)', f: function (r) { return r.dependencia; } },
    { id: 'militancia', etq: 'Militancia partidista', f: function (r) { return r.militancia; } },
    { id: 'beneficiario', etq: 'Beneficiario de programas', f: function (r) { return r.beneficiario; }, orden: ['Sí', 'No'] },
    { id: 'programa', etq: 'Programa (beneficiario)', f: function (r) { return r.programa; } },
    { id: 'municipio', etq: 'Municipio', f: function (r) { return r.municipio; } },
    { id: 'dl', etq: 'Distrito local', f: function (r) { return r.dl || 'Sin dato'; }, numerico: true },
    { id: 'seccion', etq: 'Sección', f: function (r) { return r.seccion || 'Sin dato'; }, numerico: true },
    { id: 'precision', etq: 'Precisión de la ubicación', f: function (r) { return r.precision; }, orden: ['Domicilio', 'Centroide de colonia', 'Centroide de sección'] }
  ]);
  function valores(def) {
    var c = APP.contar(M.registros, def.f), l = Object.keys(c);
    var resto = function (a, b) {
      if (/^sin (dato|registro|respuesta)$/i.test(a)) return 1;
      if (/^sin (dato|registro|respuesta)$/i.test(b)) return -1;
      return def.numerico ? (+a) - (+b) : c[b] - c[a] || a.localeCompare(b, 'es');
    };
    if (def.orden) return def.orden.filter(function (x) { return c[x]; }).concat(l.filter(function (x) { return def.orden.indexOf(x) === -1; }).sort(resto)).map(function (v) { return { v: v, n: c[v] }; });
    return l.sort(resto).map(function (v) { return { v: v, n: c[v] }; });
  }

  var ESTADO = {
    capas: { secciones: true, localidades: true, encuestados: true },
    colorear: (COLOREAR.filter(function (c) { return c.id === param.get('colorear'); })[0] || COLOREAR[0]).id,
    filtros: {}
  };
  function defColorear() { return COLOREAR.filter(function (c) { return c.id === ESTADO.colorear; })[0]; }

  // ---------------------------------------------------------------- mapa base y capas
  // los popups se desplazan para no quedar bajo la simbologia (esquina superior derecha)
  L.Popup.mergeOptions({ autoPanPaddingTopLeft: L.point(20, 20), autoPanPaddingBottomRight: L.point(300, 20) });
  var map = L.map('mapa', { zoomSnap: 0.5, minZoom: 7, fadeAnimation: false });
  var bases = {
    'Claro': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 16, attribution: 'Esri, HERE, Garmin, &copy; OpenStreetMap' }),
    'Calles': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }),
    'Satélite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18, attribution: 'Esri, Maxar' })
  };
  bases['Claro'].addTo(map);
  L.control.layers(bases, null, { position: 'bottomright' }).addTo(map);
  L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);
  var LIMITES = L.geoJSON(resGuerrero).getBounds();
  map.fitBounds(LIMITES, { padding: [10, 10] });

  var capaSecciones = CapaArcGIS.crear(resGuerrero, resGuerrero_estilo, {
    popups: false, alClic: function (f, c, ev) { L.popup({ maxWidth: 340, minWidth: 280 }).setLatLng(ev.latlng).setContent(popupSeccion(f.properties)).openOn(map); }
  });
  var capaLocalidades = CapaArcGIS.crear(locGuerrero, locGuerrero_estilo, {
    popups: false, alClic: function (f, c, ev) { L.popup({ maxWidth: 320 }).setLatLng(ev.latlng).setContent(popupLocalidad(f.properties)).openOn(map); }
  });
  var capaEncuestados = L.featureGroup();
  var CAPAS = [['secciones', 'Secciones 2024', capaSecciones], ['localidades', 'Localidades', capaLocalidades], ['encuestados', 'Encuestados', capaEncuestados]];

  // ---------------------------------------------------------------- popups
  function fila(k, v) { return '<tr><td class="k">' + esc(k) + '</td><td class="v">' + v + '</td></tr>'; }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  var PARTIDOS = ['PAN', 'PRI', 'PRD', 'PVEM', 'PT', 'MC', 'MORENA', 'MRCH'];
  function popupSeccion(p) {
    var total = num(p['TOTAL VOTOS']), gan = p['GANADOR PARTIDO'] || 'Sin dato';
    var partidos = PARTIDOS.filter(function (k) { return k in p; }).map(function (k) { return { k: k, v: num(p[k]) }; }).sort(function (a, b) { return b.v - a.v; });
    var resp = VISTA.filter(function (r) { return r.seccion === String(p.SECCION); });
    var enc = resp.length ? '<div class="pop-sub" style="margin-top:10px">Encuesta en la sección • ' + fmt(resp.length) + ' casos con los filtros</div><div class="pop-respuestas">' +
      M.preguntas.map(function (q) {
        var c = APP.contar(resp, function (r) { return r.resp[q.col]; }), top = APP.ordenarConteo(c)[0];
        return '<div><span>' + esc(corto(q.col)) + '</span>' + APP.chip(top, et(top) + ' ' + pct(c[top] / resp.length, 0)) + '</div>';
      }).join('') + '</div>' : '<div class="pop-nota">Sin casos de la encuesta en esta sección con los filtros actuales.</div>';
    return '<div class="pop-sub">DL ' + esc(p.DISTRITO_L) + ' // DF ' + esc(p.DISTRITO) + ' • ' + esc(APP.titulo(p.MUNICIPIO_N || '')) + '</div><div class="pop-tit">Sección ' + esc(p.SECCION) + '</div>' +
      '<span class="pop-banda" style="background:' + APP.color(gan) + '">2024 · Ganó ' + esc(gan) + (p['GANADOR COALICIÓN'] ? ' · coalición ' + esc(p['GANADOR COALICIÓN']) : '') + '</span>' +
      '<table class="pop-tabla">' + fila('Lista nominal', fmt(num(p['LISTA NOMINAL']))) + fila('Votos totales', fmt(total) + ' · ' + pct(num(p['PARTICIPACIÓN']))) +
      partidos.map(function (x) { return fila(x.k, '<span class="muestra" style="background:' + APP.color(x.k) + ';margin-right:6px"></span>' + fmt(x.v) + ' · ' + pct(total ? x.v / total : 0)); }).join('') +
      fila('Nulos', fmt(num(p.NULOS))) + '</table>' + enc;
  }
  function popupLocalidad(p) {
    return '<div class="pop-sub">' + esc(APP.titulo(p.NOM_MUN || '')) + ' • ' + esc(p.TAMLOC || '') + '</div><div class="pop-tit">' + esc(APP.titulo(p.NOM_LOC || 'Localidad')) + '</div>' +
      '<table class="pop-tabla">' + fila('Población 2020', fmt(num(p.POBTOT))) + fila('Mujeres / hombres', fmt(num(p.POBFEM)) + ' / ' + fmt(num(p.POBMAS))) +
      fila('18 años y más', fmt(num(p.P_18YMAS))) + fila('60 años y más', fmt(num(p.P_60YMAS))) + fila('Viviendas habitadas', fmt(num(p.TVIVHAB))) +
      fila('Escolaridad promedio', fmt(num(p.GRAPROES), 1) + ' años') + fila('Distrito local', esc(p['NUEVA DISTRITACION LOCAL2'] || '—') + (p['CAMBIO LA DISTRITITACION'] ? ' · ' + esc(p['CAMBIO LA DISTRITITACION']) : '')) +
      fila('Distrito federal', esc(p['NUEVA DISTRITACION FEDERAL2'] || '—')) + fila('Altitud', fmt(num(p.ALTITUD)) + ' m') + '</table><div class="pop-nota">Fuente: Censo de Población y Vivienda 2020 (INEGI).</div>';
  }
  function popupPersona(r) {
    var maps = r.lat !== null ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.lat + ',' + r.lon) : '';
    return '<div class="pop-sub">Sección ' + esc(r.seccion || '—') + ' • DL ' + esc(r.dl || '—') + ' // DF ' + esc(r.df || '—') + '</div><div class="pop-tit">' + esc(r.nombre || 'Sin nombre') + '</div>' +
      '<div class="pop-respuestas">' + M.preguntas.map(function (q) { return '<div><span>' + esc(corto(q.col)) + '</span>' + APP.chip(r.resp[q.col]) + '</div>'; }).join('') + '</div>' +
      '<table class="pop-tabla">' + fila('Teléfono', '<a href="tel:' + esc(r.tel) + '">' + esc(r.tel) + '</a>') + fila('Sexo · edad', esc(r.sexo) + ' · ' + (r.edad !== null ? fmt(r.edad) : '—')) +
      fila('Municipio', esc(r.municipio)) + fila('Militancia', esc(r.militancia)) + fila('Servidor público', r.servidor === 'Sí' ? esc(r.dependencia) : 'No') +
      fila('Beneficiario', r.beneficiario === 'Sí' ? esc(r.programa) : 'No') + fila('Llamada', esc(r.fecha.slice(0, 16) || '—')) + '</table>' +
      '<div class="pop-nota">' + esc(r.precision) + ': ' + esc(r.direccion || '—') + (maps ? ' • <a href="' + maps + '" target="_blank" rel="noopener">Abrir en Google Maps</a>' : '') + '</div>';
  }

  // ---------------------------------------------------------------- encuestados: un punto por caso
  // Muchos casos comparten coordenada (centroide de colonia o seccion): se acomodan en espiral alrededor de
  // ella, en pixeles, para que se vean y se puedan tocar todos; se recalcula al cambiar el zoom.
  var VISTA = [], marcadores = {}, grupos = {};
  function filtrar() {
    var activos = FILTROS.filter(function (d) { return ESTADO.filtros[d.id] && ESTADO.filtros[d.id].length; });
    return M.registros.filter(function (r) {
      for (var i = 0; i < activos.length; i++) if (ESTADO.filtros[activos[i].id].indexOf(activos[i].f(r)) === -1) return false;
      return true;
    });
  }
  function posicionar() {
    Object.keys(grupos).forEach(function (k) {
      var g = grupos[k];
      if (g.length === 1) { g[0].m.setLatLng(g[0].ll); return; }
      var base = map.latLngToLayerPoint(g[0].ll);
      g.forEach(function (x, j) {
        var r = 7 * Math.sqrt(j + 0.6), a = j * 2.39996;
        x.m.setLatLng(map.layerPointToLatLng(L.point(base.x + r * Math.cos(a), base.y + r * Math.sin(a))));
      });
    });
  }
  function dibujarEncuestados() {
    capaEncuestados.clearLayers();
    marcadores = {}; grupos = {};
    var def = defColorear();
    VISTA.forEach(function (r) {
      if (r.lat === null) return;
      var ll = L.latLng(r.lat, r.lon), k = r.lat.toFixed(6) + ',' + r.lon.toFixed(6);
      var m = L.circleMarker(ll, { radius: 5.5, fillColor: def.color(def.f(r)), fillOpacity: 0.92, color: '#ffffff', weight: 1.2 })
        .bindPopup(function () { return popupPersona(r); }, { maxWidth: 340, minWidth: 280 }).addTo(capaEncuestados);
      marcadores[r.n] = m;
      (grupos[k] = grupos[k] || []).push({ m: m, ll: ll });
    });
    posicionar();
  }
  map.on('zoomend', posicionar);

  function sincronizarCapas() {
    CAPAS.forEach(function (c) {
      if (ESTADO.capas[c[0]] && !map.hasLayer(c[2])) c[2].addTo(map);
      if (!ESTADO.capas[c[0]] && map.hasLayer(c[2])) map.removeLayer(c[2]);
    });
    if (map.hasLayer(capaEncuestados)) capaEncuestados.bringToFront();
    document.querySelectorAll('#hud_capas .pill').forEach(function (b) { b.classList.toggle('activa', !!ESTADO.capas[b.dataset.capa]); });
  }

  // ---------------------------------------------------------------- simbologia
  function filaLey(color, texto, n, forma) {
    return '<div class="ley-fila"><span class="muestra' + (forma ? ' ' + forma : '') + '" style="background:' + color + '"></span><span>' + esc(texto) + '</span>' + (n !== undefined ? '<span style="margin-left:auto;color:var(--text-muted)" class="num">' + fmt(n) + '</span>' : '') + '</div>';
  }
  function leyendaBivariada() {
    var col = {};
    resGuerrero_estilo.leyenda.forEach(function (it) {
      var m = /\(([A-Z0-9]+)\)/.exec(it.etiqueta || ''), s = resGuerrero_estilo.simbolos[it.s];
      if (m && s && s.capas && s.capas[0] && s.capas[0].relleno) col[m[1]] = s.capas[0].relleno.color;
    });
    var niv = ['L', 'M1', 'M2', 'H'], celdas = '';
    for (var i = 3; i >= 0; i--) for (var j = 0; j < 4; j++) celdas += '<div title="PAN ' + niv[i] + ' / MORENA ' + niv[j] + '" style="background:' + (col[niv[i] + niv[j]] || '#eee') + '"></div>';
    return '<div class="ley-sec">Secciones 2024 — PAN vs MORENA</div><div class="ley-biv"><div class="ley-biv-y">PAN ↑</div><div class="ley-biv-grid">' + celdas + '</div></div><div class="ley-biv-x">MORENA →</div>' +
      '<div class="ley-nota">Votación 2024 por sección: más oscuro, más votos de ambos.</div>';
  }
  function leyendaLocalidades() {
    var usadas = {};
    locGuerrero.features.forEach(function (f) { usadas[f.properties.TAMLOC] = (usadas[f.properties.TAMLOC] || 0) + 1; });
    return '<div class="ley-sec">Localidades — población 2020</div>' + locGuerrero_estilo.leyenda.filter(function (it) { return usadas[it.etiqueta]; }).map(function (it) {
      var m = (locGuerrero_estilo.simbolos[it.s] || {}).marcador || {}, svg = '';
      // el mismo simbolo de ArcGIS (estrella SVG o circulo), reducido para la leyenda
      if (m.svg) svg = m.svg.replace(/width="[^"]*" height="[^"]*"/, 'width="14" height="14"');
      else if (m.tipo === 'circulo') svg = '<svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="' + Math.max(2.5, Math.min(6, m.radio * 0.6)) + '" fill="' + (m.relleno ? m.relleno.color : 'none') +
        '" stroke="' + (m.borde ? m.borde.color : 'none') + '" stroke-width="1"/></svg>';
      return '<div class="ley-fila">' + svg + '<span>' + esc(it.etiqueta.replace(/^\d+\s*-\s*/, '')) + ' hab.</span><span style="margin-left:auto;color:var(--text-muted)">' + usadas[it.etiqueta] + '</span></div>';
    }).join('');
  }
  function construirLeyenda() {
    var html = '';
    if (ESTADO.capas.encuestados) {
      var def = defColorear(), c = APP.contar(VISTA, def.f), conPunto = VISTA.filter(function (r) { return r.lat !== null; }).length;
      html += '<div class="ley-sec">Encuestados — ' + esc(def.etq) + '</div>' +
        valores(def).filter(function (x) { return c[x.v]; }).map(function (x) { return filaLey(def.color(x.v), et(x.v), c[x.v]); }).join('') +
        '<div class="ley-nota">' + fmt(conPunto) + ' casos en el mapa. Los casos con la misma coordenada (centroide) se acomodan en espiral.</div>';
    }
    if (ESTADO.capas.localidades) html += leyendaLocalidades();
    if (ESTADO.capas.secciones) html += leyendaBivariada();
    document.getElementById('simbologia_cuerpo').innerHTML = html || '<div class="ley-nota">Sin capas encendidas.</div>';
  }
  document.getElementById('simbologia_cab').addEventListener('click', function () { document.getElementById('simbologia').classList.toggle('cerrada'); });

  // ---------------------------------------------------------------- HUD
  var hud = document.getElementById('hud_capas');
  CAPAS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pill'; b.dataset.capa = c[0]; b.textContent = c[1];
    b.addEventListener('click', function () { ESTADO.capas[c[0]] = !ESTADO.capas[c[0]]; sincronizarCapas(); construirLeyenda(); });
    hud.appendChild(b);
  });
  function cerrarListas(excepto) { document.querySelectorAll('.desplegable.abierto').forEach(function (d) { if (d !== excepto) d.classList.remove('abierto'); }); }
  document.addEventListener('click', function () { cerrarListas(null); });
  function desplegable(cont) {
    cont.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); var ab = cont.classList.contains('abierto'); cerrarListas(cont); cont.classList.toggle('abierto', !ab); });
    cont.querySelector('.lista').addEventListener('click', function (e) { e.stopPropagation(); });
  }
  (function () {
    var cont = document.getElementById('colorear'), lista = document.getElementById('colorear_lista');
    desplegable(cont);
    lista.innerHTML = COLOREAR.map(function (c) { return '<div class="opcion" role="option" data-id="' + esc(c.id) + '">' + esc(c.etq) + '</div>'; }).join('');
    lista.addEventListener('click', function (e) {
      var o = e.target.closest('.opcion');
      if (!o) return;
      ESTADO.colorear = o.dataset.id;
      cont.classList.remove('abierto');
      pintarColorear();
      dibujarEncuestados();
      construirLeyenda();
    });
  })();
  function pintarColorear() {
    document.getElementById('colorear_texto').textContent = defColorear().etq;
    document.querySelectorAll('#colorear_lista .opcion').forEach(function (o) { o.classList.toggle('activa', o.dataset.id === ESTADO.colorear); });
  }

  // ---------------------------------------------------------------- filtros laterales
  function construirFiltros() {
    var cuerpo = document.getElementById('filtros_cuerpo');
    cuerpo.innerHTML = FILTROS.map(function (d, k) {
      var vals = valores(d);
      return '<div class="filtro"><span class="label">' + esc(d.etq) + '</span><div class="desplegable" data-k="' + k + '"><button type="button" class="pill"><span>Todos</span><span class="material-symbols-outlined ico-16 chevron">expand_more</span></button>' +
        '<div class="lista"><label class="todos"><input type="checkbox" data-todos="1" checked> Todos</label>' +
        vals.map(function (x) { return '<label><input type="checkbox" value="' + esc(x.v) + '"><span>' + esc(et(x.v)) + '</span><span class="cuenta">' + fmt(x.n) + '</span></label>'; }).join('') + '</div></div></div>';
    }).join('');
    cuerpo.querySelectorAll('.desplegable').forEach(function (cont) {
      desplegable(cont);
      var d = FILTROS[+cont.dataset.k];
      cont.querySelector('.lista').addEventListener('change', function (e) {
        var c = e.target, sel = ESTADO.filtros[d.id] || [];
        if (c.dataset.todos) sel = [];
        else if (c.checked) sel = sel.concat([c.value]);
        else sel = sel.filter(function (x) { return x !== c.value; });
        ESTADO.filtros[d.id] = sel;
        pintarFiltro(cont, d);
        redibujar();
      });
    });
  }
  function pintarFiltro(cont, d) {
    var sel = ESTADO.filtros[d.id] || [], btn = cont.querySelector('button');
    btn.querySelector('span').textContent = !sel.length ? 'Todos' : sel.length === 1 ? et(sel[0]) : sel.length + ' seleccionados';
    btn.classList.toggle('con-filtro', sel.length > 0);
    cont.querySelectorAll('input').forEach(function (c) { c.checked = c.dataset.todos ? !sel.length : sel.indexOf(c.value) !== -1; });
  }
  document.getElementById('quitar_filtros').addEventListener('click', function () {
    ESTADO.filtros = {};
    document.querySelectorAll('#filtros_cuerpo .desplegable').forEach(function (cont) { pintarFiltro(cont, FILTROS[+cont.dataset.k]); });
    redibujar();
  });
  document.getElementById('filtros_toggle').addEventListener('click', function () {
    var f = document.getElementById('filtros'); f.classList.toggle('cerrado');
    document.getElementById('filtros_icono').textContent = f.classList.contains('cerrado') ? 'chevron_right' : 'chevron_left';
    setTimeout(function () { map.invalidateSize(); }, 220);
  });

  // ---------------------------------------------------------------- tabla de datos
  var orden = { i: null, dir: 1 }, MAX_FILAS = 500;
  function construirTabla() {
    var thead = document.querySelector('#tabla_datos thead'), tbody = document.querySelector('#tabla_datos tbody');
    if (!thead.children.length) {
      thead.innerHTML = '<tr>' + M.columnas.map(function (c, i) { return '<th data-i="' + i + '"><span class="th-n">' + ('0' + (i + 1)).slice(-2) + ' //</span> ' + esc(c) + '</th>'; }).join('') + '</tr>';
      thead.addEventListener('click', function (e) {
        var th = e.target.closest('th'); if (!th) return;
        var i = +th.dataset.i; orden = orden.i === i ? { i: i, dir: -orden.dir } : { i: i, dir: 1 };
        construirTabla();
      });
    }
    thead.querySelectorAll('th').forEach(function (th) { th.classList.remove('asc', 'desc'); if (+th.dataset.i === orden.i) th.classList.add(orden.dir === 1 ? 'asc' : 'desc'); });
    var lista = VISTA;
    if (orden.i !== null) {
      var i = orden.i, d = orden.dir;
      lista = lista.slice().sort(function (a, b) {
        var x = a.fila[i], y = b.fila[i], nx = parseFloat(x), ny = parseFloat(y);
        if (x === '' || y === '') return x === y ? 0 : x === '' ? 1 : -1;
        return d * (isFinite(nx) && isFinite(ny) && String(nx) === String(x).replace(/\.0+$/, '') ? nx - ny : String(x).localeCompare(String(y), 'es'));
      });
    }
    tbody.innerHTML = lista.slice(0, MAX_FILAS).map(function (r) {
      return '<tr data-n="' + r.n + '">' + r.fila.map(function (v) { return '<td title="' + esc(v) + '">' + (v === '' ? '—' : esc(v)) + '</td>'; }).join('') + '</tr>';
    }).join('');
    document.getElementById('tabla_titulo').textContent = 'Tabla de datos — ' + fmt(VISTA.length) + ' filas' + (VISTA.length > MAX_FILAS ? ' (mostrando las primeras ' + MAX_FILAS + ')' : '');
  }
  document.querySelector('#tabla_datos tbody').addEventListener('click', function (e) {
    var tr = e.target.closest('tr'); if (!tr) return;
    var m = marcadores[+tr.dataset.n]; if (!m) return;
    if (!ESTADO.capas.encuestados) { ESTADO.capas.encuestados = true; sincronizarCapas(); construirLeyenda(); }
    map.setView(m.getLatLng(), Math.max(map.getZoom(), 15));
    setTimeout(function () { m.openPopup(); }, 300);
  });
  document.getElementById('tabla_toggle').addEventListener('click', function () {
    var p = document.getElementById('tabla_panel'); p.classList.toggle('cerrado');
    document.getElementById('tabla_icono').textContent = p.classList.contains('cerrado') ? 'expand_less' : 'expand_more';
    setTimeout(function () { map.invalidateSize(); }, 50);
  });
  document.getElementById('tabla_csv').addEventListener('click', function () {
    APP.descargarCsv('respuestas-filtradas.csv', M.columnas, VISTA.map(function (r) { return r.fila; }));
  });

  // ---------------------------------------------------------------- resumen de la vista
  var modal = document.getElementById('modal');
  document.getElementById('btn_resumen').addEventListener('click', function () {
    var n = VISTA.length, activos = FILTROS.filter(function (d) { return (ESTADO.filtros[d.id] || []).length; });
    var bloques = M.preguntas.map(function (q) {
      var c = APP.contar(VISTA, function (r) { return r.resp[q.col]; });
      return '<div class="tarjeta"><div class="tarjeta-cab"><h3>' + esc(corto(q.col)) + '</h3><span class="label">N = ' + fmt(n) + '</span></div>' +
        REP.barras((ordenExcel(q.col) || APP.ordenarConteo(c)).filter(function (v) { return c[v]; }).map(function (v) { return { v: v, casos: c[v], p: c[v] / n }; })) + '</div>';
    });
    var perfil = ['sexo', 'edad'].map(function (id) {
      var d = FILTROS.filter(function (x) { return x.id === id; })[0], c = APP.contar(VISTA, d.f);
      return esc(d.etq) + ': ' + valores(d).filter(function (x) { return c[x.v]; }).map(function (x) { return '<b>' + esc(x.v) + '</b> ' + pct(c[x.v] / n, 0); }).join(' · ');
    });
    document.getElementById('modal_titulo').textContent = 'Resumen de la vista // ' + fmt(n) + ' casos';
    document.getElementById('modal_cuerpo').innerHTML = !n ? '<p>No hay casos con los filtros actuales.</p>' :
      '<p class="nota" style="margin:0">' + (activos.length ? 'Filtros: ' + activos.map(function (d) { return '<b>' + esc(d.etq) + '</b> = ' + ESTADO.filtros[d.id].map(function (v) { return esc(et(v)); }).join(', '); }).join(' • ') : 'Sin filtros: todos los casos.') +
      '<br>' + perfil.join('<br>') + (n < REP.BASE_MIN ? '<br><b style="color:var(--vw-rust-600)">Base pequeña: lea los porcentajes con cautela.</b>' : '') + '</p>' + bloques.join('');
    modal.hidden = false;
  });
  function cerrarModal() { modal.hidden = true; }
  document.getElementById('modal_cerrar').addEventListener('click', cerrarModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) cerrarModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { cerrarModal(); cerrarListas(null); } });

  // ---------------------------------------------------------------- redibujo
  function redibujar() {
    VISTA = filtrar();
    dibujarEncuestados();
    sincronizarCapas();
    construirLeyenda();
    construirTabla();
    var txt = fmt(VISTA.length) + ' de ' + fmt(M.registros.length) + ' casos';
    document.getElementById('contador').textContent = txt;
    document.getElementById('contador_filtros').textContent = txt;
  }
  construirFiltros();
  pintarColorear();
  redibujar();
})();
