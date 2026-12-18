// Utilidades compartidas del reporte: armazon (menu y barra superior), formatos, colores y el modelo de la
// base "Respuestas" (datos/estudio.js, generado con herramientas/excel_a_js.py).

var APP = (function () {
  var E = typeof ESTUDIO !== 'undefined' ? ESTUDIO : null;

  // ---------------------------------------------------------------- formatos
  function fmt(n, dec) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function pct(v, dec) { return (v === null || v === undefined || !isFinite(v)) ? '—' : fmt(v * 100, dec === undefined ? 1 : dec) + '%'; }
  function pp(v) { return fmt(Math.abs(v) * 100, 1) + ' pts'; }
  function esc(t) {
    return String(t === null || t === undefined ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function vacio(v) { v = String(v === null || v === undefined ? '' : v).trim(); return v === '' || v === '-' || v.toUpperCase() === 'NULL'; }
  function titulo(s) {
    return String(s || '').toLowerCase().replace(/(^|[\s(.\-])([a-záéíóúñü])/g, function (m, a, b) { return a + b.toUpperCase(); })
      .replace(/\b(De|Del|La|Las|Los|Y|El|En)\b/g, function (m) { return m.toLowerCase(); }).replace(/^./, function (c) { return c.toUpperCase(); });
  }
  function contar(lista, f) { var c = {}; lista.forEach(function (x) { var k = f(x); c[k] = (c[k] || 0) + 1; }); return c; }
  function ordenarConteo(c) { return Object.keys(c).sort(function (a, b) { return c[b] - c[a] || a.localeCompare(b, 'es'); }); }
  // Respuestas codificadas como invalidas en el Excel ("[inválido: 4]")
  function esInvalida(v) { return /^\[?\s*inv[aá]lid/i.test(String(v)); }
  // etiqueta para mostrar: inválidas, "Si" -> "Sí" y "Muy Mala" -> "Muy mala" (el valor original se conserva en los datos)
  function etiqueta(v) {
    v = String(v);
    if (esInvalida(v)) return 'Respuesta inválida';
    if (/^si$/i.test(v)) return 'Sí';
    if (/^muy (buena|mala|bueno|malo)$/i.test(v)) return 'Muy ' + v.split(' ')[1].toLowerCase();
    return v;
  }
  function fecha(t) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(t || ''));
    if (!m) return String(t || '');
    var meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return (+m[3]) + ' de ' + meses[+m[2] - 1] + ' de ' + m[1];
  }

  // ---------------------------------------------------------------- colores
  var C = { tinta: '#0b232d', pod: '#223843', tinta600: '#4b616d', tinta400: '#8aa1ae', tinta300: '#b3cad8', hielo: '#cee6f4',
    oxido: '#a83911', naranja: '#ff784d', ambar: '#cf921c', carbon: '#73787b', gris: '#9aa0a6' };
  // Colores institucionales de los partidos (se reconocen por nombre)
  var COLOR_PARTIDO = { PAN: '#0047ab', PRI: '#00953a', PRD: '#e0b800', PVEM: '#50b747', PT: '#d2232a', MC: '#ff7a00', MORENA: '#a50f2d', MRCH: '#7a5c99', NULOS: '#9aa0a6' };
  var PALETA = ['#0b232d', '#a83911', '#cf921c', '#2f6f8f', '#ff784d', '#7a5c99', '#5b7f3a', '#6a1b00', '#4b616d', '#8aa1ae'];
  var colores = {};
  // Cada candidato toma el color del partido del que recibe mas preferencias (tablas de flujo del Excel);
  // asi el mismo candidato tiene el mismo color en todo el reporte y en el mapa.
  (function () {
    if (!E) return;
    E.apartados.forEach(function (ap) {
      ap.bloques.forEach(function (b) {
        var cab = b.cabecera;
        if (!b.filas.length || !COLOR_PARTIDO[String(b.filas[0][0]).toUpperCase()]) return;
        for (var j = 1; j < cab.length; j++) {
          if (/^total$/i.test(cab[j]) || COLOR_PARTIDO[cab[j].toUpperCase()] || colores[cab[j]]) continue;
          var mejor = null, max = -1;
          b.filas.forEach(function (f) { if (!/^total$/i.test(f[0]) && +f[j] > max) { max = +f[j]; mejor = String(f[0]).toUpperCase(); } });
          if (mejor && COLOR_PARTIDO[mejor] && max > 0) colores[cab[j]] = COLOR_PARTIDO[mejor];
        }
      });
    });
  })();
  // Respuestas Sí/No y escalas de evaluación: tinta para lo positivo, óxido/naranja para lo negativo
  var SEMANTICO = { si: '#0b232d', no: '#a83911', muybuena: '#0b232d', buena: '#8aa1ae', regular: '#cf921c', mala: '#ff784d', muymala: '#a83911' };
  var usados = 0;
  function color(v) {
    v = String(v);
    if (SEMANTICO[norm(v)]) return SEMANTICO[norm(v)];
    if (esInvalida(v) || /^(sin dato|sin registro|sin respuesta)$/i.test(v)) return C.gris;
    if (COLOR_PARTIDO[v.toUpperCase()]) return COLOR_PARTIDO[v.toUpperCase()];
    if (!colores[v]) colores[v] = PALETA[usados++ % PALETA.length];
    return colores[v];
  }
  // texto blanco o tinta segun el contraste con el fondo
  function textoSobre(hex) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    var l = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); })
      .reduce(function (s, x, i) { return s + x * [0.2126, 0.7152, 0.0722][i]; }, 0);
    return 1.05 / (l + 0.05) >= 3 ? '#ffffff' : C.tinta;
  }
  function chip(v, txt) {
    var f = color(v);
    return '<span class="chip" style="background:' + f + ';color:' + textoSobre(f) + '">' + esc(txt === undefined ? etiqueta(v) : txt) + '</span>';
  }

  // ---------------------------------------------------------------- modelo de "Respuestas"
  var CAMPOS = {
    tel: ['numerodetelefono', 'telefono'], fecha: ['fechadelallamada', 'fecha'], duracion: ['duraciondelallamadaseg', 'duracion'],
    nombre: ['nombrecompleto', 'nombre'], sexo: ['sexo'], edad: ['edad'], servidor: ['servidorpublico'], partido: ['partidonacional', 'militancia'],
    beneficiario: ['beneficiario'], df: ['distritofederal'], dl: ['distritolocal'], municipio: ['municipio'], nomMun: ['nombremunicipio'],
    seccion: ['seccion'], lat: ['lat', 'latitud'], lon: ['lon', 'lng', 'longitud'], direccion: ['direccioncompleta', 'direccion']
  };
  // rangos de edad: los del Excel (filas EDAD MIN / EDAD MAX de los bloques "POR RANGO DE EDAD")
  function rangosEdad() {
    var r = null;
    (E ? E.apartados : []).some(function (ap) {
      return ap.bloques.some(function (b) {
        var mn = b.filas.filter(function (f) { return /edad\s*m[ií]n/i.test(f[0]); })[0], mx = b.filas.filter(function (f) { return /edad\s*m[aá]x/i.test(f[0]); })[0];
        if (!mn || !mx) return false;
        r = b.cabecera.slice(1).map(function (etq, i) { return { etiqueta: etq, min: +mn[i + 1], max: +mx[i + 1] }; });
        return true;
      });
    });
    return r || [{ etiqueta: '18–29', min: 18, max: 29 }, { etiqueta: '30–44', min: 30, max: 44 }, { etiqueta: '45–59', min: 45, max: 59 }, { etiqueta: '60+', min: 60, max: 200 }];
  }
  var modelo = null;
  function obtener() {
    if (modelo || !E) return modelo;
    var col = E.respuestas.columnas, n = col.map(norm), indice = {};
    Object.keys(CAMPOS).forEach(function (k) {
      for (var i = 0; i < CAMPOS[k].length; i++) { var j = n.indexOf(CAMPOS[k][i]); if (j !== -1 && Object.keys(indice).map(function (x) { return indice[x]; }).indexOf(j) === -1) { indice[k] = j; break; } }
    });
    // preguntas: columnas que responden un apartado (en el orden del libro)
    var preguntas = [];
    E.apartados.forEach(function (ap) { if (ap.pregunta && col.indexOf(ap.pregunta) !== -1) preguntas.push({ col: ap.pregunta, i: col.indexOf(ap.pregunta), titulo: ap.titulo }); });
    var edades = rangosEdad();
    function v(f, k) { return indice[k] === undefined ? '' : String(f[indice[k]] || '').trim(); }
    // en estas columnas el Excel marca "no" con 0 o NULL
    function nada(x) { return vacio(x) || x === '0'; }
    var registros = E.respuestas.filas.map(function (f, k) {
      var lat = parseFloat(v(f, 'lat')), lon = parseFloat(v(f, 'lon')), edad = parseInt(v(f, 'edad'), 10), dir = v(f, 'direccion');
      var r = {
        n: k, fila: f, tel: v(f, 'tel'), nombre: v(f, 'nombre'), sexo: v(f, 'sexo') || 'Sin dato', edad: isFinite(edad) ? edad : null,
        servidor: nada(v(f, 'servidor')) ? 'No' : 'Sí', dependencia: nada(v(f, 'servidor')) ? 'Sin dato' : v(f, 'servidor'),
        militancia: nada(v(f, 'partido')) ? 'Sin registro' : v(f, 'partido'),
        beneficiario: nada(v(f, 'beneficiario')) ? 'No' : 'Sí', programa: nada(v(f, 'beneficiario')) ? 'Sin dato' : v(f, 'beneficiario'),
        df: v(f, 'df'), dl: v(f, 'dl'), municipio: titulo(v(f, 'nomMun')) || 'Sin dato', seccion: v(f, 'seccion'), direccion: dir, fecha: v(f, 'fecha'),
        lat: isFinite(lat) && lat !== 0 ? lat : null, lon: isFinite(lon) && lon !== 0 ? lon : null,
        // los domicilios sin numero se ubican en el centroide de la colonia o de la seccion
        precision: /^centroide_secci/i.test(dir) ? 'Centroide de sección' : /^centroide/i.test(dir) ? 'Centroide de colonia' : dir ? 'Domicilio' : 'Sin dato'
      };
      r.rangoEdad = 'Sin dato';
      if (r.edad !== null) edades.forEach(function (e) { if (r.edad >= e.min && r.edad <= e.max) r.rangoEdad = e.etiqueta; });
      r.resp = {};
      preguntas.forEach(function (p) { r.resp[p.col] = String(f[p.i] || '').trim() || 'Sin respuesta'; });
      return r;
    });
    modelo = { meta: E.meta, columnas: col, indice: indice, preguntas: preguntas, edades: edades, registros: registros };
    return modelo;
  }

  // ---------------------------------------------------------------- armazon de las paginas
  // titulo del estudio sin el prefijo de marca ni el nombre de la hoja de origen ("• RESPUESTAS (2)")
  function estudioCorto() { return E ? String(E.meta.titulo || '').replace(/^VERNIER\s*\/\/\s*/i, '').replace(/\s*•\s*RESPUESTAS\b.*$/i, '') : ''; }
  function enlaceApartado(i) { return 'apartado.html?a=' + (i + 1); }
  function armazon(opciones) {
    var pagina = document.body.getAttribute('data-pagina'), actual = opciones.apartado;
    var items = [{ href: 'index.html', icono: 'menu_book', texto: 'Resumen del estudio', activo: pagina === 'resumen' }];
    (E ? E.apartados : []).forEach(function (ap, i) {
      items.push({ href: enlaceApartado(i), icono: !ap.pregunta ? 'conversion_path' : /rechazo/i.test(ap.titulo) ? 'block' : /reconoc/i.test(ap.titulo) ? 'visibility' : /evalua/i.test(ap.titulo) ? 'speed' : /continu/i.test(ap.titulo) ? 'autorenew' : 'how_to_vote',
        texto: ap.titulo.replace(/^\d+\.?\s*/, '').replace(/\s*\/\/.*$/, ''), activo: pagina === 'apartado' && actual === i });
    });
    items.push({ href: 'mapa.html', icono: 'radar', texto: 'Mapa interactivo', activo: pagina === 'mapa' });
    var nav = items.map(function (it, i) {
      return '<a href="' + it.href + '"' + (it.activo ? ' class="activo" aria-current="page"' : '') + ' title="' + esc(it.texto) + '"><span class="material-symbols-outlined">' + it.icono +
        '</span><span class="nav-texto">' + esc(it.texto) + '</span><span class="nav-num">' + ('0' + (i + 1)).slice(-2) + '</span></a>';
    }).join('');
    var sidebar = document.getElementById('sidebar');
    sidebar.className = 'sidebar';
    sidebar.innerHTML = '<a class="sidebar-logo" href="index.html" title="Vernier — Consultoría Global y Estudios de Opinión"><img src="assets/img/vernier-logo-white.png" alt="Vernier"></a>' +
      '<div class="sidebar-codigo"><span><span class="dot"></span><span class="label">Guerrero // CHIH</span></span><span class="label">N = ' + fmt(E ? E.meta.filas : 0) + '</span></div>' +
      '<nav class="nav">' + nav + '</nav>' +
      '<div class="sidebar-pie"><span class="label">Vernier // Estudios de opinión</span></div>';
    var top = document.getElementById('topbar');
    top.className = 'topbar';
    top.innerHTML = '<button class="menu-btn" type="button" title="Menú"><span class="material-symbols-outlined">menu</span></button>' +
      '<div class="topbar-titulo"><h2>/' + esc(opciones.titulo) + '</h2><span class="label">' + esc(estudioCorto()) + '</span></div>' +
      (opciones.contador === false ? '' : '<span class="contador"><span class="dot dot-vivo"></span><span id="contador">' + (E ? fmt(E.meta.filas) + ' casos' : 'Sin datos') + '</span></span>');
    document.title = opciones.titulo + ' — ' + (estudioCorto() || 'Vernier');
    var velo = document.createElement('div');
    velo.className = 'velo';
    document.body.appendChild(velo);
    top.querySelector('.menu-btn').addEventListener('click', function () { document.body.classList.add('menu-abierto'); });
    velo.addEventListener('click', function () { document.body.classList.remove('menu-abierto'); });
    var cont = document.querySelector('.contenido.con-grabado');
    if (cont) {
      var g = document.createElement('div');
      g.className = 'grabado';
      g.setAttribute('aria-hidden', 'true');
      g.innerHTML = '<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1"><circle cx="600" cy="400" r="380" stroke-dasharray="4 8"/><circle cx="600" cy="400" r="260"/><circle cx="600" cy="400" r="140" stroke-dasharray="2 6"/><line x1="0" x2="1200" y1="400" y2="400" stroke-width=".8"/><line x1="600" x2="600" y1="0" y2="800" stroke-width=".8"/><line x1="100" x2="1100" y1="360" y2="360" stroke-dasharray="6 12" stroke-width=".5"/><line x1="100" x2="1100" y1="440" y2="440" stroke-dasharray="6 12" stroke-width=".5"/></svg>';
      cont.insertBefore(g, cont.firstChild);
    }
    if (!E) {
      var aviso = document.createElement('div');
      aviso.className = 'tarjeta';
      aviso.innerHTML = '<p>Falta <b>datos/estudio.js</b>. Ejecute <code>python herramientas/excel_a_js.py</code> en la carpeta del proyecto.</p>';
      (document.querySelector('.contenido') || document.body).appendChild(aviso);
    }
  }

  function descargarCsv(nombre, columnas, filas) {
    var q = function (v) { v = v === null || v === undefined ? '' : String(v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var t = '﻿' + columnas.map(q).join(',') + '\n' + filas.map(function (f) { return f.map(q).join(','); }).join('\n') + '\n';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' }));
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  return {
    E: E, C: C, COLOR_PARTIDO: COLOR_PARTIDO, fmt: fmt, pct: pct, pp: pp, esc: esc, norm: norm, vacio: vacio, titulo: titulo, fecha: fecha,
    contar: contar, ordenarConteo: ordenarConteo, esInvalida: esInvalida, etiqueta: etiqueta, color: color, textoSobre: textoSobre, chip: chip,
    obtener: obtener, armazon: armazon, enlaceApartado: enlaceApartado, estudioCorto: estudioCorto, descargarCsv: descargarCsv
  };
})();
