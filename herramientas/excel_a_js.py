# Convierte el Excel de resultados (el .xlsx de la carpeta del proyecto) en datos/estudio.js, que cargan todas las paginas del reporte.
#
# Uso (desde la carpeta del proyecto, con el Excel cerrado o sincronizado):
#     python herramientas/excel_a_js.py ["ruta/al/archivo.xlsx"]
# Requiere openpyxl (pip install openpyxl).
#
# Que lee:
#   - Hoja de base de datos (la que se llama "Respuestas"; si no existe, la ultima): una fila por respuesta.
#     Se conservan TODAS sus columnas y valores. Alimenta el mapa interactivo.
#   - Cada una de las demas hojas es un apartado del reporte, en el orden del libro. De cada hoja se toman:
#       fila con "VERNIER // ..."        -> encabezado del estudio
#       primera fila que empieza con "/"  -> titulo del apartado
#       fila "N = ... PREGUNTA: X"        -> subtitulo (y la columna de "Respuestas" que responde, X)
#       cada fila siguiente con "/"       -> un bloque: la fila de abajo es el encabezado y las siguientes,
#                                            hasta una fila vacia u otro "/", son sus renglones.
#     Para agregar un apartado basta con agregar una hoja con ese mismo formato. Los valores se leen ya
#     calculados (las hojas usan formulas sobre "Respuestas"): guarde el libro en Excel antes de convertir.

import datetime
import json
import os
import re
import shutil
import sys
import tempfile
import unicodedata

import openpyxl

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# por defecto, el unico .xlsx de la carpeta del proyecto (se ignoran los temporales "~$" de Excel)
_libros = sorted(f for f in os.listdir(RAIZ) if f.lower().endswith('.xlsx') and not f.startswith('~$'))
ENTRADA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, _libros[0] if _libros else 'Resultados Guerrero 2.xlsx')
SALIDA = os.path.join(RAIZ, 'datos', 'estudio.js')
HOJA_BASE = 'Respuestas'


def norm(t):
    t = unicodedata.normalize('NFD', str(t or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', t)


def texto(v):
    if v is None:
        return ''
    if isinstance(v, datetime.datetime):
        return v.strftime('%Y-%m-%d %H:%M:%S')
    if isinstance(v, datetime.date):
        return v.strftime('%Y-%m-%d')
    if isinstance(v, float) and v.is_integer():
        return str(int(v))
    return str(v).strip()


def valor(v):
    # en las tablas de los apartados se conservan los numeros como numeros
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return round(v, 10)
    return texto(v)


def recortar(fila):
    fila = list(fila)
    while fila and fila[-1] in (None, ''):
        fila.pop()
    return fila


def leer_apartado(ws, columnas_base):
    ap = {'hoja': ws.title, 'titulo': ws.title, 'subtitulo': '', 'pregunta': None, 'notas': [], 'bloques': []}
    estudio = None
    bloque = None
    esperando_cabecera = False
    for fila in ws.iter_rows(values_only=True):
        celdas = recortar(fila)
        # primera celda con contenido (las hojas dejan la columna A vacia)
        inicio = next((i for i, x in enumerate(celdas) if x not in (None, '')), None)
        if inicio is None:
            bloque = None
            continue
        celdas = celdas[inicio:]
        primero = texto(celdas[0])
        solo = len([x for x in celdas if x not in (None, '')]) == 1
        if solo and primero.upper().startswith('VERNIER'):
            estudio = primero
        elif solo and primero.startswith('/') and ap['titulo'] == ws.title:
            ap['titulo'] = primero.lstrip('/').strip()
        elif solo and re.match(r'^N\s*=', primero, re.I):
            ap['subtitulo'] = primero
            m = re.search(r'PREGUNTA:\s*(.+)$', primero, re.I)
            if m:
                ap['pregunta'] = next((c for c in columnas_base if norm(c) == norm(m.group(1))), None)
        elif solo and primero.lower().startswith('nota'):
            ap['notas'].append(primero)
        elif solo and primero.startswith('/'):
            bloque = {'titulo': primero.lstrip('/').strip(), 'cabecera': [], 'filas': []}
            ap['bloques'].append(bloque)
            esperando_cabecera = True
        elif bloque is not None and esperando_cabecera:
            bloque['cabecera'] = [texto(x) for x in celdas]
            esperando_cabecera = False
        elif bloque is not None:
            bloque['filas'].append([valor(x) for x in celdas] + [''] * (len(bloque['cabecera']) - len(celdas)))
        else:
            ap['notas'].append(' '.join(texto(x) for x in celdas if x not in (None, '')))
    return ap, estudio


def main():
    tmp = os.path.join(tempfile.mkdtemp(), 'estudio.xlsx')
    shutil.copyfile(ENTRADA, tmp)  # Excel u OneDrive pueden tener bloqueado el original
    libro = openpyxl.load_workbook(tmp, read_only=True, data_only=True)
    hojas = libro.sheetnames
    base = next((h for h in hojas if h.strip().lower() == HOJA_BASE.lower()), hojas[-1])

    filas = [[texto(c) for c in r] for r in libro[base].iter_rows(values_only=True)]
    columnas = [c.strip() for c in filas[0]]
    while columnas and not columnas[-1]:
        columnas.pop()
    datos = [(r + [''] * len(columnas))[:len(columnas)] for r in filas[1:] if any(x != '' for x in r)]

    apartados, titulo_estudio = [], ''
    for h in hojas:
        if h == base:
            continue
        ap, est = leer_apartado(libro[h], columnas)
        titulo_estudio = titulo_estudio or est or ''
        if ap['bloques']:
            apartados.append(ap)
    libro.close()

    estudio = {
        'meta': {'archivo': os.path.basename(ENTRADA), 'hojaBase': base, 'titulo': titulo_estudio,
                 'cargado': datetime.datetime.now().isoformat(timespec='seconds'), 'filas': len(datos)},
        'apartados': apartados,
        'respuestas': {'columnas': columnas, 'filas': datos},
    }
    with open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Generado por herramientas/excel_a_js.py a partir de ' + estudio['meta']['archivo'] + '. No editar a mano.\n')
        f.write('var ESTUDIO = ' + json.dumps(estudio, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('%s: %d apartados (%s); base "%s": %d filas, %d columnas -> %s' % (
        estudio['meta']['archivo'], len(apartados), ', '.join(a['hoja'] for a in apartados), base, len(datos), len(columnas), SALIDA))


if __name__ == '__main__':
    main()
