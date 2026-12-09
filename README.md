# NorBlue BI v4.0 · Inteligencia Comercial

Aplicación web/PWA local (sin dependencias externas ni servidores requeridos) orientada al área comercial, rediseñada con paleta corporativa naranja de alto contraste y compatibilidad nativa con `ventas_historicas.xlsx` y `sistema_ventas.xlsx`.

## Novedades v4.0
- **Paleta profesional naranja**: Identidad visual renovada (`#EA580C` / `#C2410C` sobre superficie cálida `#FAF7F2` y barra lateral oscura `#1C1917`), encabezados de exportación XLSX en naranja corporativo y semáforo semántico.
- **Pestañas rediseñadas y agrupadas** en 4 bloques comerciales:
  1. **Dirección comercial**: Dashboard Ejecutivo, Informes Comerciales (exportación XLSX multi-hoja + impresión/PDF).
  2. **Ventas y colocación**: Colocación por Sector (incluye matrices Sector × Familia y Sector × Asesor), Histórico de Ventas, Productos y Mix, Asesores y Cuotas.
  3. **Clientes y recompra**: Tipo de Cliente (clasificación comercial + ciclo de vida), Análisis de Recompra (tasa global, evolución mensual, tiempo a 2da compra, pronóstico 30 días, cohortes), Semaforización y Cartera (Verde / Amarillo / Naranja / Rojo / Gris combinando ciclo de compra, caída de volumen, Morosidad, Base Negativa y Score Crediticio), Inteligencia Comercial (Pareto ABC, RFM, Venta Cruzada).
  4. **Datos y gobierno**: Limpiador de Datos integrado, Datos Maestros, Calidad y Sistema.
- **Limpiador de Datos integrado**: Diagnostica y corrige variantes de razón social por RUC/DNI, espacios/monedas, líneas duplicadas exactas, sincronización Clasificación ↔ Sector y permite asignar clasificación rápida a clientes pendientes o exportar `ventas_historicas_limpias.xlsx`.
- **Carga directa**:
  - Ventas: `ventas_historicas.xlsx` (hoja `Ventas históricas`, 11 columnas).
  - Maestros: `sistema_ventas.xlsx` (`CARTERA`, `CLIENTES 2.0`, `PARAMETROS 2.0`, `HISTORIAL COSTOS`, `METAS MENSUALES APP`, `HISTORIAL ASIGNACIONES`, además de `MOROSIDAD`, `BASE NEGATIVA` e `HISTORICO SCORE CLIENTES`).

## Uso local
1. Descomprime `NorBlue-BI-v4.0.zip`.
2. Abre `index.html` en Chrome/Edge (o sirve la carpeta con un servidor estático local como `npx serve .` o GitHub Pages).
3. Carga `sistema_ventas.xlsx` desde **Datos Maestros** y `ventas_historicas.xlsx` desde el botón **Cargar ventas (.xlsx)** en la barra lateral.

## Pruebas automáticas
```bash
node --test tests/*.test.cjs
```
